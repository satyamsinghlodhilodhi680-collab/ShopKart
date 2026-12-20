const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const User = require("../models/user");
const {
  getAccount,
  updateProfile,
  addAddress,
  deleteAddress,
  validateAddress,
} = require("../controllers/accountController");

const originalFindById = User.findById;
const originalFindByIdAndUpdate = User.findByIdAndUpdate;

afterEach(() => {
  User.findById = originalFindById;
  User.findByIdAndUpdate = originalFindByIdAndUpdate;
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

function createUser(addresses = []) {
  addresses.create = (data) => ({
    ...data,
    _id: `507f1f77bcf86cd79943901${addresses.length + 1}`,
  });
  addresses.id = (id) => addresses.find((address) => address._id === id);
  return {
    _id: "customer-1",
    name: "Customer",
    email: "customer@example.com",
    phone: "9876543210",
    role: "customer",
    addresses,
    save: async () => {},
  };
}

function validAddress(overrides = {}) {
  return {
    label: "Home",
    fullName: "Shopper",
    phone: "9876543210",
    address: "10 Market Road",
    city: "Bhopal",
    state: "Madhya Pradesh",
    pincode: "462001",
    isDefault: false,
    ...overrides,
  };
}

test("account endpoint returns profile and saved address fields without password data", async () => {
  const user = createUser();
  User.findById = async () => user;
  const response = createResponse();

  await getAccount({ userId: "customer-1" }, response, (error) => {
    throw error;
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.user.email, "customer@example.com");
  assert.equal(response.body.user.phone, "9876543210");
  assert.equal(response.body.user.addresses.length, 0);
  assert.equal("password" in response.body.user, false);
});

test("profile patch updates only supplied safe fields", async () => {
  const user = createUser();
  let actualUpdate;
  User.findByIdAndUpdate = async (_id, update) => {
    actualUpdate = update;
    user.name = update.$set.name;
    return user;
  };
  const response = createResponse();

  await updateProfile(
    { userId: "customer-1", body: { name: "  New Name  " } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(actualUpdate, { $set: { name: "New Name" } });
  assert.equal(response.body.user.phone, "9876543210");
});

test("profile update rejects invalid phone without changing the user", async () => {
  let updateCalled = false;
  User.findByIdAndUpdate = async () => {
    updateCalled = true;
  };
  const response = createResponse();

  await updateProfile(
    { userId: "customer-1", body: { phone: "123" } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 400);
  assert.equal(updateCalled, false);
});

test("address validation requires delivery fields and accepts valid Indian details", () => {
  assert.equal(validateAddress(validAddress()), "");
  assert.match(validateAddress(validAddress({ phone: "123" })), /phone/i);
  assert.match(validateAddress(validAddress({ pincode: "123" })), /pincode/i);
  assert.match(validateAddress(validAddress({ isDefault: "true" })), /boolean/i);
});

test("first saved address is made default and persisted", async () => {
  const user = createUser();
  User.findById = async () => user;
  const response = createResponse();

  await addAddress(
    { userId: "customer-1", body: validAddress() },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 201);
  assert.equal(user.addresses.length, 1);
  assert.equal(user.addresses[0].isDefault, true);
  assert.equal(response.body.address._id, "507f1f77bcf86cd799439011");
});

test("deleting a default address promotes the next saved address", async () => {
  const secondAddress = {
    _id: "507f1f77bcf86cd799439012",
    isDefault: false,
    deleteOne() {},
  };
  const firstAddress = {
    _id: "507f1f77bcf86cd799439011",
    isDefault: true,
    deleteOne() {
      const index = user.addresses.indexOf(this);
      user.addresses.splice(index, 1);
    },
  };
  const user = createUser([firstAddress, secondAddress]);
  User.findById = async () => user;
  const response = createResponse();

  await deleteAddress(
    { userId: "customer-1", params: { addressId: "507f1f77bcf86cd799439011" } },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 200);
  assert.equal(user.addresses.length, 1);
  assert.equal(user.addresses[0].isDefault, true);
});
