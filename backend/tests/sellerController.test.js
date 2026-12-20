const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const User = require("../models/user");
const {
  submitSellerApplication,
  reviewSellerApplication,
} = require("../controllers/sellerController");

const originalFindById = User.findById;

afterEach(() => {
  User.findById = originalFindById;
});

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function createApplicant() {
  return {
    _id: "507f1f77bcf86cd799439011",
    name: "Shopper",
    email: "shopper@example.test",
    role: "customer",
    sellerApplication: { status: "none", businessName: "", submittedAt: null },
    save: async () => {},
  };
}

test("seller applications remain customer accounts until an admin approves them", async () => {
  const applicant = createApplicant();
  User.findById = async () => applicant;
  const applicationResponse = createResponse();

  await submitSellerApplication(
    { userId: applicant._id, body: { businessName: "Local Goods" } },
    applicationResponse,
    (error) => { throw error; }
  );
  assert.equal(applicationResponse.statusCode, 201);
  assert.equal(applicant.role, "customer");
  assert.equal(applicant.sellerApplication.status, "pending");

  const approvalResponse = createResponse();
  await reviewSellerApplication(
    {
      params: { userId: applicant._id },
      body: { status: "approved" },
    },
    approvalResponse,
    (error) => { throw error; }
  );
  assert.equal(approvalResponse.statusCode, 200);
  assert.equal(applicant.role, "seller");
  assert.equal(applicant.sellerApplication.status, "approved");
});

test("rejected applications keep customer permissions and client role claims are rejected", async () => {
  const applicant = createApplicant();
  applicant.sellerApplication = {
    status: "pending",
    businessName: "Local Goods",
    submittedAt: new Date(),
  };
  User.findById = async () => applicant;

  const rejectionResponse = createResponse();
  await reviewSellerApplication(
    {
      params: { userId: applicant._id },
      body: { status: "rejected" },
    },
    rejectionResponse,
    (error) => { throw error; }
  );
  assert.equal(rejectionResponse.statusCode, 200);
  assert.equal(applicant.role, "customer");
  assert.equal(applicant.sellerApplication.status, "rejected");

  const invalidResponse = createResponse();
  await reviewSellerApplication(
    {
      params: { userId: applicant._id },
      body: { status: "approved", role: "admin" },
    },
    invalidResponse,
    (error) => { throw error; }
  );
  assert.equal(invalidResponse.statusCode, 400);
});
