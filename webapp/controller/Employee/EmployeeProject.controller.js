// sap.ui.define([
//     "sap/ui/core/mvc/Controller",
//     "sap/ui/model/json/JSONModel",
//     "sap/m/MessageToast",
//     // "../formatter",
//     "sap/employeeapp/firebaseConfig",
// ], function (Controller, JSONModel, MessageToast, FirebaseConfig) {
//     "use strict";
//     return Controller.extend('sap.employeeapp.controller.Employee.EmployeeProject', {
//         formatter: {
//             statusColor: function (sStatus) {
//                 switch ((sStatus || '').toLowerCase()) {
//                     case "completed":
//                         return "Success";  // Just return the state string
//                     case "active":
//                         return "Success";
//                     case "pending":
//                         return "Error";
//                     case "planning":
//                         return "Warning";
//                     default:
//                         return "None";
//                 }
//             }
//         },
//         statusClass: function (sStatus) {
//             switch ((sStatus || '').toLowerCase()) {
//                 case "completed":
//                     return "status-completed";
//                 case "active":
//                     return "status-active";
//                 case "pending":
//                     return "status-pending";
//                 case "planning":
//                     return "status-planning";
//                 default:
//                     return "status-default";
//             }
//         },

//         onInit: function () {
//             // this.oModel = new JSONModel({ Project: [] });
//             // this.getView().setModel(this.oModel, "Project");
//             this._loadSubmittedProject();
//             console.log("EmployeeProject is running")
//         },
//           _getCurrentUser: function () {
//             return new Promise((resolve, reject) => {
//                 FirebaseConfig.auth.onAuthStateChanged(async (currentUser) => {
//                     if (!currentUser) {
//                         MessageToast.show("User not logged in.");
//                         console.log("UID: null");
//                         return reject("No user logged in");
//                     }

//                     try {
//                         const uid = currentUser.uid;
//                         console.log("UID:", uid);

//                         const snapshot = await FirebaseConfig.db
//                             .collection("employees")
//                             .where("uid", "==", uid)
//                             .limit(1)
//                             .get();

//                         if (snapshot.empty) {
//                             MessageToast.show("Employee profile not found.");
//                             return reject("Employee profile not found");
//                         }

//                         const employeeDoc = snapshot.docs[0];
//                         const employeeData = {
//                             id: employeeDoc.id,
//                             ...employeeDoc.data()
//                         };

//                         console.log("Employee data:", employeeData);

//                         // Store in a global model (accessible across app)
//                         const oEmployeeModel = new JSONModel(employeeData);
//                         sap.ui.getCore().setModel(oEmployeeModel, "EmployeeModel");

//                         resolve(employeeData);
//                     } catch (error) {
//                         console.error("Error fetching employee:", error);
//                         reject(error);
//                     }
//                 });
//             });
//         },
//               _loadSubmittedProject: async function () {
//             try {
//                 const employee = await this._getCurrentUser();
//                 if (!employee || !employee.name) return;

//                 const ProjectSnap = await FirebaseConfig.db
//                     .collection("Project")
//                     .where("EmployeeName", "==", employee.name)
//                     .get();

//                 const aProjects = ProjectSnap.docs.map(doc => ({
//                     id: doc.id,
//                     ...doc.data()
//                 }));

//                 console.log("Projects:", aProjects);

//                 const oModel = new JSONModel({ Projects: aProjects });
//                 this.getView().setModel(oModel, "Project");

//             } catch (error) {
//                 console.error("Error loading projects:", error);
//                 MessageToast.show("Could not load Project data.");
//             }
//         }
//     });
// });

//     const currentUser = firebase.auth.currentUser;
//     const uid = currentUser ? currentUser.uid : null;
//     const db = firebase.db;

//     if (!uid) {
//         MessageToast.show("User not logged in.");
//         return;
//     }
//     const projectSnapshot = await FirebaseConfig.db.collection("Project").where()

//     const teamMap = {};

//     projectSnapshot.forEach(doc => {
//         const data = doc.data();
//         const team = data.team;
//         const project = data.project;
//         const status = data.status;
//         const manager = data.manager;
//         const deadline = data.deadline;

//         if (!teamMap[team]) {
//             teamMap[team] = {
//                 team: team,
//                 currentProjects: [],
//                 completedProjects: [],
//                 pendingProjects: [],
//                 nextDeliverable: ""
//             };
//         }

//         if (status === "completed") {
//             teamMap[team].completedProjects.push(project);
//         } else if (status === "pending") {
//             teamMap[team].pendingProjects.push(project);
//         }
//         else {
//             teamMap[team].currentProjects.push(project);
//             teamMap[team].nextDeliverable = deadline; // optional: choose earliest deadline logic
//         }
//         // Always keep the earliest deadline
//         if (
//             deadline &&
//             (!teamMap[team].nextDeliverable ||
//                 new Date(deadline) < new Date(teamMap[team].nextDeliverable))
//         ) {
//             teamMap[team].nextDeliverable = deadline;
//         }
//     });


//     // Now store this data into Firebase under TeamProjectsTracking
//     const teamProjectsRef = FirebaseConfig.db.collection("TeamProjectsTracking");

//     // Firestore batch for speed and atomicity
//     const batch = FirebaseConfig.db.batch();

//     Object.values(teamMap).forEach(teamObj => {
//         // Use team name as the document ID
//         const docRef = teamProjectsRef.doc(teamObj.team);
//         batch.set(docRef, teamObj);
//     });

//     await batch.commit();

//     MessageToast.show("Team & Project Tracking data updated!");
// },

sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/employeeapp/firebaseConfig",
    "sap/m/MessageToast"
], function (Controller, JSONModel, FirebaseConfig, MessageToast) {
    "use strict";

    return Controller.extend("sap.employeeapp.controller.Employee.EmployeeProject", {
        formatter: {
            statusColor: function (sStatus) {
                switch ((sStatus || '').toLowerCase()) {
                    case "completed":
                        return "Success";  // Just return the state string
                    case "active":
                        return "Success";
                    case "pending":
                        return "Error";
                    case "planning":
                        return "Warning";
                    default:
                        return "None";
                }
            }
        },
        statusClass: function (sStatus) {
            switch ((sStatus || '').toLowerCase()) {
                case "completed":
                    return "status-completed";
                case "active":
                    return "status-active";
                case "pending":
                    return "status-pending";
                case "planning":
                    return "status-planning";
                default:
                    return "status-default";
            }
        },
        onInit: function () {
            FirebaseConfig.auth.onAuthStateChanged(async (user) => {
                if (user) {
                    await this._initController(user.uid);
                    console.log(user.employeeName)
                } else {
                    console.log("User is not logged in ")
                }

            })
            this._initController();
            this._loadChart();
            // this._loadProject();
            console.log("Employee Project is running")
            //   var oModel = new JSONModel(oData);
            //   this.getView().setModel(oModel, "ProjectsModel");
        },
        async _initController(uid) {
            try {
                const snapshot = await FirebaseConfig.db.collection("employees")
                    .where("uid", "==", uid)
                    .limit(1)
                    .get();

                if (snapshot.empty) {
                    // sap.m.MessageBox.warning("Employee Data not found");
                    return;
                }

                const doc = snapshot.docs[0];
                const employeeData = {
                    ...doc.data(),
                    _docId: doc.id   // store Firestore doc ID properly
                };
                //  Load leave balance
                await this._loadProject(employeeData);

            } catch (error) {
                console.error("Error initializing controller:", error);
                sap.m.MessageBox.error("Failed to load employee data");
            }
        },
        onNavBack: function () {
            window.history.go(-1);
        },

        _loadChart: function () {
            // Load Google Charts
            google.charts.load("current", { packages: ["corechart"] });
            google.charts.setOnLoadCallback(this._drawChart.bind(this));
        },

        _drawChart: function () {
            var data = google.visualization.arrayToDataTable([
                ["Task", "Hours per Day"],
                ["Design", 8],
                ["Development", 12],
                ["Testing", 6],
                ["Review", 4]
            ]);

            var options = {
                title: "Project Status Distribution",
                pieHole: 0.4,
                height: 300,
                chartArea: { width: "90%", height: "80%" }
            };

            var chart = new google.visualization.PieChart(document.getElementById("statusChartDiv"));
            chart.draw(data, options);
        },
        // _getCurrentUser: function () {
        //     return new Promise((resolve, reject) => {
        //         FirebaseConfig.auth.onAuthStateChanged(async (currentUser) => {
        //             if (!currentUser) {
        //                 MessageToast.show("User not logged in.");
        //                 console.log("UID: null");
        //                 return reject("No user logged in");
        //             }

        //             try {
        //                 const uid = currentUser.uid;
        //                 console.log("UID:", uid);

        //                 const snapshot = await FirebaseConfig.db
        //                     .collection("employees")
        //                     .where("uid", "==", uid)
        //                     .limit(1)
        //                     .get();

        //                 if (snapshot.empty) {
        //                     MessageToast.show("Employee profile not found.");
        //                     return reject("Employee profile not found");
        //                 }

        //                 const employeeDoc = snapshot.docs[0];
        //                 const employeeData = {
        //                     id: employeeDoc.id,
        //                     ...employeeDoc.data()
        //                 };

        //                 console.log("Employee data:", employeeData);

        //                 // Store in a global model (accessible across app)
        //                 const oEmployeeModel = new JSONModel(employeeData);
        //                 sap.ui.getCore().setModel(oEmployeeModel, "EmployeeModel");

        //                 resolve(employeeData);
        //             } catch (error) {
        //                 console.error("Error fetching employee:", error);
        //                 reject(error);
        //             }
        //         });
        //     });
        // },
           _loadProject(employee) {
            try {
                if (!employee || !employee.name) {
                    console.error("Employee name missing:", employee);
                    MessageToast.show("Employee name missing in database.");
                    return;
                }

                // real-time employee projects
                FirebaseConfig.db.collection("Project")
                    .where("EmployeeName", "==", employee.name)
                    .onSnapshot((projectSnap) => {
                        const aProjects = projectSnap.docs.map(doc => ({
                            id: doc.id,
                            ...doc.data()
                        }));

                        if (aProjects.length === 0) {
                            console.log("No projects found for", employee.name);
                            MessageToast.show("No projects assigned.");
                            this.getView().setModel(new JSONModel({ Projects: [], Team: [] }), "Project");
                            return;
                        }

                        // real-time team projects
                        const teamName = aProjects[0].team;
                        FirebaseConfig.db.collection("Project")
                            .where("team", "==", teamName)
                            .onSnapshot((teamSnap) => {
                                const teamProjects = teamSnap.docs.map(doc => ({
                                    id: doc.id,
                                    ...doc.data()
                                }));

                                console.log("Employee projects:", aProjects);
                                console.log("Team projects:", teamProjects);

                                const oModel = new JSONModel({
                                    Projects: aProjects,
                                    Team: teamProjects
                                });
                                this.getView().setModel(oModel, "Project");
                            });
                    });

            } catch (error) {
                console.error("Error loading projects:", error);
                MessageToast.show("Could not load project data.");
            }
        },
    });
});
