const accountFixtures = Object.freeze({
  customer: {
    name: "ShopKart Security Customer",
    email: "security-customer@shopkart.test",
    passwordEnv: "SHOPKART_TEST_CUSTOMER_PASSWORD",
    role: "customer",
  },
  sellerA: {
    name: "ShopKart Security Seller A",
    email: "security-seller-a@shopkart.test",
    passwordEnv: "SHOPKART_TEST_SELLER_A_PASSWORD",
    role: "seller",
  },
  sellerB: {
    name: "ShopKart Security Seller B",
    email: "security-seller-b@shopkart.test",
    passwordEnv: "SHOPKART_TEST_SELLER_B_PASSWORD",
    role: "seller",
  },
  admin: {
    name: "ShopKart Security Admin",
    email: "security-admin@shopkart.test",
    passwordEnv: "SHOPKART_TEST_ADMIN_PASSWORD",
    role: "admin",
  },
});

const productFixtures = Object.freeze([
  Object.freeze({
    id: "671000000000000000000001",
    name: "Security Fixture Seller A Product",
    seller: "sellerA",
    price: 125,
  }),
  Object.freeze({
    id: "671000000000000000000002",
    name: "Security Fixture Seller B Product",
    seller: "sellerB",
    price: 250,
  }),
]);

const orderFixtureId = "671000000000000000000010";

module.exports = { accountFixtures, productFixtures, orderFixtureId };
