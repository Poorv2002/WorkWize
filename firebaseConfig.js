sap.ui.define([], function () {
  "use strict";

  // Firebase must be loaded via global `firebase` (from index.html CDN)
  if (typeof firebase === 'undefined') {
    throw new Error("Firebase not loaded. Check CDN scripts in index.html");
  }

  // Firebase configuration
  const firebaseConfig = {
    apiKey: "AIzaSyCNQxSkjZD-Pqy-xPsP-BEhaKJ3eGjZpHk",
    authDomain: "employeeapp-d5387.firebaseapp.com",
    projectId: "employeeapp-d5387",
    storageBucket: "employeeapp-d5387.appspot.com",
    messagingSenderId: "52526224411",
    appId: "1:52526224411:web:543fa0d19bfb63d23e94be",
    measurementId: "G-3P6BNPP2QM"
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




