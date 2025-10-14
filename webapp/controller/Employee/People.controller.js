sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/employeeapp/firebaseConfig",
    "sap/employeeapp/model/formatter"
], function (Controller, JSONModel, MessageToast, FirebaseConfig,formatter) {
    "use strict";
    return Controller.extend("sap.employeeapp.controller.EmployeeManagement", {
         formatter: formatter,
        onInit: function () {
            this.oModel = new JSONModel({ Employee: [] });
            this.getView().setModel(this.oModel, "Employee");
            this.fetchData();

        },
        async onSubmitEmployee() {
            const oView = this.getView();

            const id = oView.byId("_empId").getValue();
            const name = oView.byId("_empName").getValue();
            const branch = oView.byId("_empBranch").getValue();
            const role = oView.byId("_empRole").getValue();
            const team = oView.byId("_empTeam").getValue();
            const contract = oView.byId("_empContract").getValue();
            const phoneNumber = oView.byId("_empPhone").getValue();
            const status = oView.byId("_empStatus").getValue();

            const email = oView.byId("_empEmail").getValue();
            const password = oView.byId("_empPassword").getValue();

            try {
                // ✅ Create Firebase Auth account
                const userCredential = await FirebaseConfig.auth.createUserWithEmailAndPassword(email, password);
                const uid = userCredential.user.uid;

                // ✅ Store full employee profile in Firestore
                const employeeData = {
                    id,
                    name,
                    branch,
                    role: "employee",
                    team,
                    contract,
                    phoneNumber,
                    status,
                    email,
                    createdAt: new Date().toISOString(),
                    uid: uid
                };

                await FirebaseConfig.db.collection("employees").add(employeeData);
                // 👇 Also add user role info in "users" collection for login navigation
                await FirebaseConfig.db.collection("users").doc(uid).set({
                    email: email,
                    role: "employee"
                });


                MessageToast.show(`Employee ${name} added. Login: ${email}`);
                this.onCloseDialog();
                await this.fetchData();

            } catch (error) {
                console.error("Error adding employee or creating user:", error);
                MessageToast.show("Error adding employee");
            }
        },

        fetchData: async function () {
            const querySnapshot = await FirebaseConfig.db.collection("employees").get();
            const employees = [];
            const branches = new Set();
            const teams = new Set();
            querySnapshot.forEach(doc => {
                const data = doc.data();
                data._docId = doc.id; // <-- add Firestore document ID here
                (employees.push(data));
                if (data.branch) branches.add(data.branch);  // ✅ Collect unique branches
                if (data.team) teams.add(data.team);
            });
            this.oModel.setProperty("/Employees", employees);
            this.oModel.setProperty("/FilteredEmployees", employees);
            // this.oModel.setProperty("/branches", Array.from(branches).map(branch => ({ branch })));
            // this.oModel.setProperty("/teams", Array.from(teams).map(team => ({ team })));
            const branchesArray = Array.from(branches).map(branch => ({ branch }));
            const teamsArray = Array.from(teams).map(team => ({ team }));

            branchesArray.unshift({ branch: "All" });  // Adds value at beggininf of array
            teamsArray.unshift({ team: "All" });

            this.oModel.setProperty("/branches", branchesArray);
            this.oModel.setProperty("/teams", teamsArray);

            // Also force dropdowns to select 'All' initially
            this.byId("_branchFilter").setSelectedKey("All");
            this.byId("_divisionFilter").setSelectedKey("All");
        },
        onAddUser() {
            this.getView().byId("_empId").setValue("");
            this.getView().byId("_empName").setValue("");
            this.getView().byId("_empBranch").setValue("");
            this.getView().byId("_empRole").setValue("");
            this.getView().byId("_empTeam").setValue("");
            this.getView().byId("_empContract").setValue("");
            this.getView().byId("_empPhone").setValue("");
            this.getView().byId("_empStatus").setValue("");
            this.byId("_UserDialog").open();
        },
        onCloseDialog() {
            this.byId("_UserDialog").close();
        },
        onFilterChange: function () {
            const branchKey = this.byId("_branchFilter").getSelectedKey();
            const teamKey = this.byId("_divisionFilter").getSelectedKey();
            const searchText = this.byId("_searchField").getValue().toLowerCase();

            const allEmployees = this.oModel.getProperty("/Employees");
            let filteredEmployees = allEmployees;

            // Filter by branch
            if (branchKey && branchKey !== "All") {
                filteredEmployees = filteredEmployees.filter(emp => emp.branch === branchKey);
            }

            // Filter by team
            if (teamKey && teamKey !== "All") {
                filteredEmployees = filteredEmployees.filter(emp => emp.team === teamKey);
            }

            // Filter by name (case insensitive)
            if (searchText) {
                filteredEmployees = filteredEmployees.filter(emp =>
                    emp.name && emp.name.toLowerCase().includes(searchText)
                );

            }

            // Update filtered data
            this.oModel.setProperty("/FilteredEmployees", filteredEmployees);
        },
        onDeletePress: async function (oEvent) {
            const oButton = oEvent.getSource();
            const empId = oButton.getCustomData()[0].getKey(); // get employee ID
            console.log(empId)

            try {
                // Get collection reference
                const querySnapshot = await FirebaseConfig.db.collection("employees")
                    .where("id", "==", empId)
                    .get();

                if (!querySnapshot.empty) {
                    // Delete matching document
                    await querySnapshot.forEach(async (doc) => {
                        await FirebaseConfig.db.collection("employees").doc(doc.id).delete();
                    });

                    MessageToast.show("Employee deleted successfully");
                    await this.fetchData(); // refresh table
                } else {
                    // MessageToast.show("Employee not found ");
                    console.log("No data found")
                }

            } catch (error) {
                MessageToast.show("Error deleting employee ");
                console.error("Firebase delete error:", error);
            }
        },
        onOpenLeaveBalanceDialog: function (oEvent) {
            // Store selected employee ID for later
            // Get the binding context and employee data
            const oBindingContext = oEvent.getSource().getBindingContext("Employee");
            if (!oBindingContext) {
                console.error("No binding context found");
                return;
            }

            const oEmployee = oBindingContext.getObject();
            if (!oEmployee) {
                console.error("No employee data found");
                return;
            }

            // Store the employee data and document ID
            this._selectedEmployee = oEmployee;
            this._selectedEmployeeDocId = oEmployee._docId;


            if (!this.leaveDialog) {
                this.leaveDialog = sap.ui.xmlfragment(this.getView().getId(), "sap.employeeapp.view.fragments.LeaveBalance", this);
                this.getView().addDependent(this.leaveDialog);
            }
            this.leaveDialog.open();
        },

        onSaveLeaveBalance: async function () {
            const annual = parseInt(this.byId("annualLeaveInput").getValue(), 10) || 0;
            const sick = parseInt(this.byId("sickLeaveInput").getValue(), 10) || 0;
            const casual = parseInt(this.byId("casualLeaveInput").getValue(), 10) || 0;
             console.log(annual)

            try {
                if (!this._selectedEmployeeDocId) {
                    MessageToast.show("No employee selected for update");
                    return;
                }

                const docRef = FirebaseConfig.db.collection("employees").doc(this._selectedEmployeeDocId);
                await docRef.update({
                    leaveBalance: {
                        annual: annual,
                        sick: sick,
                        casual: casual
                    }
                });
                // console.log(annual)
                sap.m.MessageToast.show("Leave balance updated successfully!");
                this.leaveDialog.close();
            } catch (err) {
                sap.m.MessageToast.show("Error updating leave balance!");
                console.error(err);
            }
        },
       

    });
});