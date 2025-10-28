sap.ui.define([], function () {
  "use strict";

  // Firebase must be loaded via global `firebase` (from index.html CDN)
  if (typeof firebase === 'undefined') {
    throw new Error("Firebase not loaded. Check CDN scripts in index.html");
  }

  // Firebase configuration
  const firebaseConfig = {
    apiKey: "Your_api_key",
    authDomain: "your_authdomain",
    projectId: "your_projectId",
    storageBucket: "your_storageBucket",
    messagingSenderId: "your_messagingSenderid",
    appId: "your_appid",
    measurementId: "your_measurementId"
  };

  // Initialize Firebase only once
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  // Get the FieldValue object from firebase
  const FieldValue = firebase.firestore.FieldValue;
  // Return what you want to use in your app
  return {
    firebase: firebase,
    db: firebase.firestore(),
    auth: firebase.auth(),
    FieldValue: FieldValue
  };
});




