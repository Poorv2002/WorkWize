sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/employeeapp/firebaseConfig",
    // "sap/employeeapp/model/formatter",
    "sap/m/MessageBox",
], function (Controller, JSONModel, firebase, MessageBox) {
    "use strict";

    return Controller.extend("sap.employeeapp.controller.Dashboard", {
        onInit() {
            firebase.auth.onAuthStateChanged(async (user) => {
                if (user) {
                    await this._initController(user.uid);
                    console.log(user.uid);
                } else {
                    console.log("User is not logged in")
                }

            })
        },
        async _initController(uid) {
            try {
                const snapshot = await firebase.db.collection("employees")
                    .where("uid", "==", uid)
                    .limit(1)
                    .get();

                if (snapshot.empty) {
                    sap.m.MessageBox.warning("Employee Data not found");
                    return;
                }

                const doc = snapshot.docs[0];
                const employeeData = {
                    ...doc.data(),
                    _docId: doc.id   // store Firestore doc ID properly
                };
                const oModel = new JSONModel({ employee: employeeData });
                this.getView().setModel(oModel, "Employee");
                //  Load leave balance
                await this. _listenNotifications(employeeData._docId)
                // await this.updateNotification(employeeData._docId);

            } catch (error) {
                console.error("Error initializing controller:", error);
                sap.m.MessageBox.error("Failed to load employee data");
            }
        },
         _listenNotifications(employeeId) {
            if (!employeeId) return;

            firebase.db.collection("Notification").doc(employeeId)
                .onSnapshot((docSnap) => {
                    try {
                        let notifications = [];
                        if (docSnap.exists) {
                            notifications = docSnap.data().notifications || [];
                        }

                        this.getView().setModel(new JSONModel({ Notification: notifications }), "notification");

                        // Auto-update as read whenever new snapshot arrives
                        // this.updateNotification(employeeId, notifications);
                    } catch (err) {
                        console.error("Error in onSnapshot notifications:", err);
                    }
                });
        },
        async updateNotification() {
              const employeeModel = this.getView().getModel("Employee");
              if (!employeeModel) return;
               const employeeId = employeeModel.getProperty("/employee/_docId");
               if (!employeeId) return;

            const docSnap = await firebase.db.collection("Notification").doc(employeeId).get();
            if (!docSnap.exists) return;

            let notifications = docSnap.data().notifications || [];

            // Mark all as read
            notifications = notifications.map(n => ({ ...n, read: true }));

            await firebase.db.collection("Notification")
                .doc(employeeId)
                .set({ notifications }, { merge: true });

            this.getView().getModel("notification").setData({ Notification: notifications });
            this.getView().getModel("notification").refresh();

            await this.closeNotify(employeeId);
        },

        async closeNotify(employeeId) {
            if (!employeeId) return;

            const docSnap = await firebase.db.collection("Notification").doc(employeeId).get();
            const notifyData = docSnap.data();
            const notifications = notifyData?.notifications || [];

            const allRead = notifications.every(n => n.read === true);

            if (allRead) {
                this.getView().getModel("notification").setProperty("/Notification", []);
            }
            this.getOwnerComponent().getRouter().navTo("EmployeeDashboard", {}, true);
        }
    });
});