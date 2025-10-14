sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/employeeapp/firebaseConfig",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
], function (Controller, FirebaseConfig, JSONModel, MessageToast) {
    "use strict";
    return Controller.extend("sap.employeeapp.controller.Employee.EmployeeMain", {
        formatter: {
            unreadCount: function (notifications) {
                if (!notifications) return "";
                const count = notifications.filter(n => !n.read).length;
                return count > 0 ? count.toString() : ""; // empty string hides badge
            }
        },
        onInit() {
            this.getOwnerComponent().getRouter().navTo('EmployeeDashboard')
            this.getView().setModel(new JSONModel({ Notification: [] }), "notification");

            // Load current user first
            this._getCurrentUser().then((employee) => {
                this.postNotification(employee.docId)
                this._loadNotifications(employee.docId);
            });

            // Optional: refresh notifications every 30s
            setInterval(() => {
                const employeeModel = this.getView().getModel("Employee");
                if (employeeModel) {
                    const employeeId = employeeModel.getProperty("/employee/docId");
                    this._loadNotifications(employeeId);
                }
            }, 30000);

        },

        _getCurrentUser: async function () {
            return new Promise((resolve, reject) => {
                FirebaseConfig.auth.onAuthStateChanged(async (currentUser) => {
                    if (!currentUser) {
                        MessageToast.show("User not logged in.");
                        return reject("No user logged in");
                    }

                    try {
                        const uid = currentUser.uid;
                        const snapshot = await FirebaseConfig.db
                            .collection("employees")
                            .where("uid", "==", uid)
                            .limit(1)
                            .get();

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
                        this.getView().setModel(oModel, "Employee");

                        resolve(employeeItem);
                    } catch (error) {
                        console.error("Error fetching employee:", error);
                        reject(error);
                    }
                });
            });
        },
        async postNotification(employeeId) {
            if (!employeeId) return;

            const now = new Date();
            const dd = String(now.getDate()).padStart(2, "0");
            const mm = String(now.getMonth() + 1).padStart(2, "0");
            const yy = String(now.getFullYear()).slice(-2);
            const today = `${dd}-${mm}-${yy}`;

            const notification = [];
            const leaveNotify = [];

            try {
                // Get employee details
                const docRef = FirebaseConfig.db.collection('employees').doc(employeeId);
                const docSnap = await docRef.get();
                const employee = docSnap.data();

                // Load old notifications from Firestore
                const notifySnap = await FirebaseConfig.db.collection("Notification").doc(employeeId).get();
                let existing = [];
                if (notifySnap.exists) {
                    existing = notifySnap.data().notifications || [];
                }

                // Timesheet notifications
                const timesheetSnap = await FirebaseConfig.db
                    .collection("Timesheet")
                    .where("employeeName", "==", employee.name)
                    .get();

                timesheetSnap.docs.forEach(doc => {
                    const t = doc.data();
                    if (t.submittedAt === today) {
                        const statusLower = t.status.toLowerCase();
                        const notif = {
                            id: doc.id,
                            employee: t.employeeName,
                            status: t.status,
                            date: t.submittedAt,
                            response: statusLower === 'approved'
                                ? 'Your Timesheet has been approved. Please check!'
                                : 'Oops! Your Timesheet has been rejected. Please check!',
                            category: 'Timesheet status',
                            read: false
                        };
                        notification.push(notif);
                    }
                });

                // Leave notifications
                const leaveSnap = await FirebaseConfig.db
                    .collection("LeaveRequests")
                    .where("name", "==", employee.name)
                    .get();

                leaveSnap.docs.forEach(doc => {
                    const leaveData = doc.data();
                    if (leaveData.submittedAt === today) {
                        const statusLower = leaveData.status.toLowerCase();
                        let response = "No update available"; // default
                        switch (statusLower) {
                            case 'approved':
                                response = 'Your leave request has been approved.pls check';
                                break;
                            case 'pending admin approval':
                                response = 'Your leave request is submitted waiting for admin approval'
                                break;
                            case 'rejected':
                                response = 'Oops Your leave request is rejected .Please try again'
                                break;
                            default:
                                response = 'Status update available. Please check.'; // fallback
                        }
                        console.log(response)
                        const notif = {
                            id: doc.id,
                            status: leaveData.status,
                            date: leaveData.submittedAt,
                            response: response,
                            category: 'Leave status',
                            read: false
                        };
                        leaveNotify.push(notif);
                    }
                });

                // Merge notifications
                let allNotifications = [...notification, ...leaveNotify];

                // Preserve read state of existing notifications
                allNotifications = allNotifications.map(n => {
                    const match = existing.find(e => e.id === n.id);
                    return match ? { ...n, read: match.read } : n;
                });

                // Set model
                const oModel = this.getView().getModel("notification");
                if (oModel) {
                    oModel.setProperty("/Notification", allNotifications);
                    oModel.refresh(true);
                } else {
                    this.getView().setModel(new JSONModel({ Notification: allNotifications }), "notification");
                }

                // Save back to Firestore
                await FirebaseConfig.db
                    .collection("Notification")
                    .doc(employeeId)
                    .set({ notifications: allNotifications }, { merge: true });

            } catch (error) {
                MessageToast.show("Error in displaying data");
                console.error("Error in postNotification:", error);
            }
        },
        _loadNotifications: async function (employeeId) {
            if (!employeeId) return;

            const that = this;
            FirebaseConfig.db.collection("Notification")
                .doc(employeeId)
                .onSnapshot((docSnap) => {
                    if (docSnap.exists) {
                        const notifications = docSnap.data().notifications || [];
                        const oModel = that.getView().getModel("notification");
                        if (oModel) {
                            oModel.setProperty("/Notification", notifications);
                            oModel.refresh(true);
                        } else {
                            that.getView().setModel(new sap.ui.model.json.JSONModel({ Notification: notifications }), "notification");
                        }
                    }
                }, (err) => {
                    console.error("Realtime notifications error:", err);
                });
        },
        onItemSelect(oEvent) {
            
            const sKey = oEvent.getParameter("item").getKey();
            this.getOwnerComponent().getRouter().navTo(sKey);
            if(sKey==="logout"){
                 if (sap.ui.getCore().getModel("Employee")) {
                   sap.ui.getCore().setModel(null, "Employee");
             }
            localStorage.clear();
            this.getOwnerComponent().getRouter().navTo("login", {}, true);
            }
        },

        onNavBar: function () {
            const sPage = this.byId("nav");
            const isOpen = sPage.getSideExpanded();
            sPage.setSideExpanded(!isOpen);
        },

        onNotify() {
            this.getOwnerComponent().getRouter().navTo('notification');
        }
    });
});
