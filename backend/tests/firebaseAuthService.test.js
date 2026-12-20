const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const {
  createFirebaseAuthService,
} = require("../services/firebaseAuthService");

const originalProjectId = process.env.FIREBASE_PROJECT_ID;

afterEach(() => {
  if (originalProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
  else process.env.FIREBASE_PROJECT_ID = originalProjectId;
});

function createAdminSdk() {
  const calls = {
    initialized: [],
    verified: [],
    credentialCount: 0,
  };
  const adminSdk = {
    apps: [],
    credential: {
      applicationDefault() {
        calls.credentialCount += 1;
        return { type: "application-default" };
      },
    },
    initializeApp(options, name) {
      const app = { name, options };
      this.apps.push(app);
      calls.initialized.push({ options, name });
      return app;
    },
    auth(app) {
      return {
        async verifyIdToken(idToken, checkRevoked) {
          calls.verified.push({ app, idToken, checkRevoked });
          return { uid: "verified-user" };
        },
      };
    },
  };
  return { adminSdk, calls };
}

test("Firebase ID-token verification uses the configured project and checks revocation", async () => {
  process.env.FIREBASE_PROJECT_ID = "shopkart-test-project";
  const { adminSdk, calls } = createAdminSdk();
  const service = createFirebaseAuthService(adminSdk);

  const decodedToken = await service.verifyFirebaseIdToken("firebase-id-token");

  assert.equal(decodedToken.uid, "verified-user");
  assert.equal(calls.initialized[0].options.projectId, "shopkart-test-project");
  assert.equal(calls.initialized[0].options.credential.type, "application-default");
  assert.deepEqual(calls.verified[0], {
    app: adminSdk.apps[0],
    idToken: "firebase-id-token",
    checkRevoked: true,
  });
  assert.equal(calls.credentialCount, 1);
});

test("Firebase verification fails explicitly when the project ID is missing", async () => {
  delete process.env.FIREBASE_PROJECT_ID;
  const { adminSdk } = createAdminSdk();
  const service = createFirebaseAuthService(adminSdk);

  await assert.rejects(service.verifyFirebaseIdToken("firebase-id-token"), {
    statusCode: 503,
    message: "Firebase Authentication is not configured.",
  });
  assert.equal(adminSdk.apps.length, 0);
});

test("Firebase verification refuses to reuse an app configured for another project", async () => {
  process.env.FIREBASE_PROJECT_ID = "expected-project";
  const { adminSdk } = createAdminSdk();
  adminSdk.apps.push({
    name: "shopkart-firebase-auth",
    options: { projectId: "different-project" },
  });
  const service = createFirebaseAuthService(adminSdk);

  await assert.rejects(service.verifyFirebaseIdToken("firebase-id-token"), {
    statusCode: 503,
    message: "Firebase project configuration does not match.",
  });
});
