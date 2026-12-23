import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/database";

const app = createApp();
const password = "Strong-test-password-2026";
const suffix = randomUUID();
const emailA = `auth-a-${suffix}@example.com`;
const emailB = `auth-b-${suffix}@example.com`;
const jobPostingIds: string[] = [];
const userIds: string[] = [];

afterAll(async () => {
  if (jobPostingIds.length) {
    await prisma.jobPosting.deleteMany({ where: { id: { in: jobPostingIds } } });
  }
  if (userIds.length) {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
});

describe("authentication and account isolation", () => {
  it("registers, logs in, persists a session, protects APIs, and isolates candidate data", async () => {
    const unauthenticated = await request(app).get("/api/candidates");
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.body.error.code).toBe("UNAUTHORIZED");

    const invalidRegistration = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email: emailA, password: "short" });
    expect(invalidRegistration.status).toBe(400);

    const registrationA = await request(app)
      .post("/api/auth/register")
      .send({ name: "Account A", email: emailA, password });
    expect(registrationA.status).toBe(201);
    expect(registrationA.body.token).toBeTruthy();
    expect(registrationA.body.user.email).toBe(emailA);
    userIds.push(registrationA.body.user.id);

    const duplicate = await request(app)
      .post("/api/auth/register")
      .send({ name: "Account A", email: emailA, password });
    expect(duplicate.status).toBe(409);

    const badLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: emailA, password: "wrong-password" });
    expect(badLogin.status).toBe(401);

    const loginA = await request(app)
      .post("/api/auth/login")
      .send({ email: emailA, password });
    expect(loginA.status).toBe(200);
    const tokenA = loginA.body.token as string;

    const session = await request(app)
      .get("/api/auth/session")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(session.status).toBe(200);
    expect(session.body.authenticated).toBe(true);
    expect(session.body.user.id).toBe(registrationA.body.user.id);

    const registrationB = await request(app)
      .post("/api/auth/register")
      .send({ name: "Account B", email: emailB, password });
    expect(registrationB.status).toBe(201);
    userIds.push(registrationB.body.user.id);
    const tokenB = registrationB.body.token as string;

    const postingA = await prisma.jobPosting.create({
      data: { title: "Role A", rawText: "Role A description", extracted: "{}" }
    });
    const postingB = await prisma.jobPosting.create({
      data: { title: "Role B", rawText: "Role B description", extracted: "{}" }
    });
    jobPostingIds.push(postingA.id, postingB.id);

    const runA = await prisma.screeningRun.create({
      data: { userId: registrationA.body.user.id, jobPostingId: postingA.id, status: "COMPLETED" }
    });
    const runB = await prisma.screeningRun.create({
      data: { userId: registrationB.body.user.id, jobPostingId: postingB.id, status: "COMPLETED" }
    });
    const candidateA = await prisma.candidate.create({
      data: { screeningRunId: runA.id, name: "Candidate A", email: "candidate-a@example.com" }
    });
    const candidateB = await prisma.candidate.create({
      data: { screeningRunId: runB.id, name: "Candidate B", email: "candidate-b@example.com" }
    });

    const ownCandidates = await request(app)
      .get("/api/candidates")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(ownCandidates.status).toBe(200);
    expect(ownCandidates.body.candidates.map((candidate: { candidateId: string }) => candidate.candidateId))
      .toEqual([candidateA.id]);

    const foreignCandidate = await request(app)
      .get(`/api/candidates/${candidateB.id}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(foreignCandidate.status).toBe(404);

    const ownDashboard = await request(app)
      .get("/api/dashboard")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(ownDashboard.status).toBe(200);
    expect(ownDashboard.body.stats.totalCandidates).toBe(1);

    const otherAccountCandidates = await request(app)
      .get("/api/candidates")
      .set("Authorization", `Bearer ${tokenB}`);
    expect(otherAccountCandidates.status).toBe(200);
    expect(otherAccountCandidates.body.candidates.map((candidate: { candidateId: string }) => candidate.candidateId))
      .toEqual([candidateB.id]);

    const malformedToken = await request(app)
      .get("/api/candidates")
      .set("Authorization", "Bearer invalid.token");
    expect(malformedToken.status).toBe(401);

    const invalidPdf = await request(app)
      .post("/api/screen")
      .set("Authorization", `Bearer ${tokenA}`)
      .field("jobDescription", "A sufficiently long job description for the upload validation test.")
      .attach("resumes", Buffer.from("not a real PDF"), {
        filename: "fake.pdf",
        contentType: "application/pdf"
      });
    expect(invalidPdf.status).toBe(400);
    expect(invalidPdf.body.error.code).toBe("INVALID_PDF");

    const invalidFileType = await request(app)
      .post("/api/screen")
      .set("Authorization", `Bearer ${tokenA}`)
      .field("jobDescription", "A sufficiently long job description for the upload validation test.")
      .attach("resumes", Buffer.from("plain text"), {
        filename: "resume.txt",
        contentType: "text/plain"
      });
    expect(invalidFileType.status).toBe(400);
    expect(invalidFileType.body.error.code).toBe("INVALID_FILE_TYPE");
  }, 20_000);
});
