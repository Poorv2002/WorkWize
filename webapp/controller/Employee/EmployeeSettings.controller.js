sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/employeeapp/firebaseConfig"
], function (Controller, JSONModel, MessageToast, FirebaseConfig) {
    "use strict";

    return Controller.extend("sap.employeeapp.controller.Employee.EmployeeSettings", {
        onInit() {
            this.initController();
        },
        initController: async function () {
            const employeeData = await this._getCurrentUser();
            if (employeeData) {
                this.byId("employeename").setValue(employeeData.id);
                this.byId("updatedEmail").setValue(employeeData.email);
                this.byId("updatedNo").setValue(employeeData.phoneNumber);
                this.byId("updatedadd").setValue(employeeData.address || "")
                this.byId("employeeManager").setValue(employeeData.team || "")
            }
        },
        _getCurrentUser: function () {
            const userRole = localStorage.getItem("userRole");
            if (userRole !== "employee") {
                return Promise.resolve(null); // Not an employee, return null
            }

            return new Promise((resolve, reject) => {
                FirebaseConfig.auth.onAuthStateChanged((currentUser) => {
                    if (!currentUser) {
                        MessageToast.show("User not logged in.");
                        console.log("UID: null");
                        return reject("No user logged in");
                    }

                    const uid = currentUser.uid;
                    console.log("UID:", uid);

                    //  Use onSnapshot for real-time updates
                    const unsubscribe = FirebaseConfig.db
                        .collection("employees")
                        .where("uid", "==", uid)
                        .limit(1)
                        .onSnapshot(
                            (snapshot) => {
                                if (snapshot.empty) {
                                    // MessageToast.show("Employee profile not found.");
                                    return reject("Employee profile not found");
                                }

                                const employeeDoc = snapshot.docs[0];
                                const employeeItem = {
                                    docId: employeeDoc.id,
                                    ...employeeDoc.data()
                                };

                                const oModel = new JSONModel({ employee: employeeItem });
                                sap.ui.getCore().setModel(oModel, "Employee");

                                console.log("Employee data (real-time):", employeeItem);
                                resolve(employeeItem);
                            },
                            (error) => {
                                console.error("Error fetching employee (real-time):", error);
                                reject(error);
                            }
                        );

                    // Optionally return unsubscribe function if you want to stop listening later
                    // return unsubscribe;
                });
            });
        },
        updateInfo: async function () {
            try {
                const employee = await this._getCurrentUser();
                const docId = employee.docId;

                // Get values safely
                const oNameInput = this.byId("employeename")?.getValue();
                const oEmailInput = this.byId("updatedEmail")?.getValue();
                const oPhoneInput = this.byId("updatedNo")?.getValue();
                const oAddrInput = this.byId("updatedadd")?.getValue();

                if (!oNameInput || !oEmailInput || !oPhoneInput || !oAddrInput) {
                    MessageToast.show("Please fill all required fields.");
                    return;
                }

                const data = {
                    name: oNameInput,
                    email: oEmailInput,
                    phoneNumber: oPhoneInput,
                    address: oAddrInput
                };

                console.log("Updating employee:", data);

                // ✅ Update Firestore with docId
                await FirebaseConfig.db.collection("employees").doc(docId).update(data);

                MessageToast.show("Employee details updated successfully!");
            } catch (err) {
                console.error("Error in updating employee:", err);
                MessageToast.show("Error in updating employee.");
            }
        },

        // onSignout: function () {
        //     var oRouter = this.getOwnerComponent().getRouter();
        //      // Clear employee model
        //      if (sap.ui.getCore().getModel("Employee")) {
        //            sap.ui.getCore().setModel(null, "Employee");
        //      }
        //     localStorage.clear();
        //     oRouter.navTo("login", {}, true);
        // }
    });
});
