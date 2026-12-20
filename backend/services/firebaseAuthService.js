const admin = require("firebase-admin");

const appName = "shopkart-firebase-auth";

function createFirebaseAuthService(adminSdk) {
  function getFirebaseAuth() {
    const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
    if (!projectId) {
      const error = new Error("Firebase Authentication is not configured.");
      error.statusCode = 503;
      throw error;
    }

    let app = adminSdk.apps.find((candidate) => candidate.name === appName);
    if (app && app.options.projectId !== projectId) {
      const error = new Error("Firebase project configuration does not match.");
      error.statusCode = 503;
      throw error;
    }

    if (!app) {
      app = adminSdk.initializeApp(
        {
          credential: adminSdk.credential.applicationDefault(),
          projectId,
        },
        appName
      );
    }

    return adminSdk.auth(app);
  }

  return {
    async verifyFirebaseIdToken(idToken) {
      return getFirebaseAuth().verifyIdToken(idToken, true);
    },
  };
}

module.exports = {
  ...createFirebaseAuthService(admin),
  createFirebaseAuthService,
};
