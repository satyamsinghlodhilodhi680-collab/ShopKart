require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../models/user");
const Product = require("../models/Product");
const Order = require("../models/order");
const {
  accountFixtures,
  productFixtures,
  orderFixtureId,
} = require("../fixtures/securityTestFixtures");

function assertSafeTestEnvironment() {
  if (!["development", "test"].includes(process.env.NODE_ENV)) {
    throw new Error("Set NODE_ENV to development or test.");
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI is required.");
  }

  let parsedUri;
  try {
    parsedUri = new URL(mongoUri);
  } catch {
    throw new Error("MONGO_URI must be a valid local MongoDB URI.");
  }

  const localHosts = new Set(["127.0.0.1", "localhost", "::1"]);
  const databaseName = decodeURIComponent(parsedUri.pathname.slice(1));
  if (
    parsedUri.protocol !== "mongodb:" ||
    !localHosts.has(parsedUri.hostname) ||
    databaseName !== "shopkart_security_test"
  ) {
    throw new Error(
      "Seeding is restricted to loopback MongoDB database shopkart_security_test."
    );
  }

  for (const account of Object.values(accountFixtures)) {
    const password = process.env[account.passwordEnv];
    if (typeof password !== "string" || password.length < 12) {
      throw new Error(
        `${account.passwordEnv} must be set to a password of at least 12 characters.`
      );
    }
  }
}

async function seedAccounts() {
  const users = {};

  for (const [key, account] of Object.entries(accountFixtures)) {
    const user =
      (await User.findOne({ email: account.email })) ||
      new User({ email: account.email });
    user.name = account.name;
    user.email = account.email;
    user.password = process.env[account.passwordEnv];
    user.role = account.role;
    user.isActive = true;
    await user.save();
    users[key] = user;
  }

  return users;
}

async function seedFixtures(users) {
  const productIds = productFixtures.map(
    (product) => new mongoose.Types.ObjectId(product.id)
  );
  const orderId = new mongoose.Types.ObjectId(orderFixtureId);

  await Order.deleteOne({ _id: orderId });
  await Product.deleteMany({ _id: { $in: productIds } });

  const products = await Product.create(
    productFixtures.map((fixture) => ({
      _id: new mongoose.Types.ObjectId(fixture.id),
      name: fixture.name,
      description: `Non-production isolation fixture for ${fixture.seller}.`,
      price: fixture.price,
      category: "Security Test",
      seller: users[fixture.seller]._id,
      stock: 5,
      isActive: true,
    }))
  );

  await Order.create({
    _id: orderId,
    user: users.customer._id,
    customer: { fullName: "ShopKart Security Customer", phone: "0000000000" },
    shippingAddress: {
      address: "Local security test fixture",
      city: "Test City",
      state: "Test State",
      pincode: "000000",
    },
    items: products.map((product) => ({
      productId: String(product._id),
      seller: product.seller,
      name: product.name,
      price: product.price,
      quantity: 1,
      orderStatus: "placed",
    })),
    subtotal: products.reduce((sum, product) => sum + product.price, 0),
    paymentMethod: "cod",
    paymentStatus: "pending",
    orderStatus: "placed",
  });
}

async function main() {
  assertSafeTestEnvironment();
  await mongoose.connect(process.env.MONGO_URI);
  const users = await seedAccounts();
  await seedFixtures(users);
  console.log("Security test accounts and seller-isolation fixtures are ready.");
}

main()
  .catch(() => {
    console.error(
      "Security test seeding failed. Check the local test database and required environment variables."
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
