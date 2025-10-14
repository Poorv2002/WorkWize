sap.ui.define([
    'sap/m/MessageBox',
    "sap/ui/core/mvc/Controller",
    "sap/employeeapp/firebaseConfig",
    "sap/employeeapp/model/LeaveAI",
], function (MessageBox, Controller, firebase, leaveAI) {
    "use strict"
    // const CASUAL_LEAVES_PER_MONTH = 1;
    // const CASUAL_LEAVES_PER_YEAR = CASUAL_LEAVES_PER_MONTH * 12;

    // const ANNUAL_PER_YEAR = 27;
    // const SICK_PER_YEAR = 12;
    // const PERSONAL_PER_YEAR = 12;

    if (!window.tf) {
        console.error("TensorFlow.js not loaded. Check index.html");
    }
    return Controller.extend('sap.employeeapp.controller.Employee.LeaveRequest', {

        onInit() {
            //listening fb fe
            firebase.auth.onAuthStateChanged(async (user) => {
                if (user) {
                    await this._initController(user.uid);
                } else {
                    console.log("User is not logged in ")
                }

            })
            this._initAI();
            // this._initAI();
            // this._initController();
            // this.loadLeaveBalance();
        },
        async _initAI() {
            try {
                // Initialize AI model
                await leaveAI.init();

                // Load or train model
                if (!leaveAI.isModelLoaded()) {
                    await this._trainModelWithHistoricalData();
                }
            } catch (error) {
                console.error("AI initialization failed:", error);
            }
        },
        async _initController(uid) {
            try {
                firebase.db.collection("employees")
                    .where("uid", "==", uid)
                    .limit(1)
                    .onSnapshot(async (snapshot) => {
                        if (snapshot.empty) {
                            // sap.m.MessageBox.warning("Employee Data not found");
                            return;
                        }
                        const doc = snapshot.docs[0];
                        const employeeData = doc.data();
                        const employeeId = employeeData.id;
                        const leaveBalDoc = await firebase.db.collection("leaveBalances").doc(employeeId).get();
                        let leaveBalanceData;
                        if (leaveBalDoc.exists) {
                            // Case 1: Employee already has a record in leaveBalances (use latest data)
                            leaveBalanceData = leaveBalDoc.data();
                            console.log("Loaded leave balance from leaveBalances collection");
                        } else {
                            // Case 2: No updated record — fall back to admin-provided data
                            const defaultBalances = employeeData.leaveBalance || {};
                            leaveBalanceData = {
                                AnnualLeave: defaultBalances.annual ?? 27,
                                SickLeave: defaultBalances.sick ?? 12,
                                PersonalLeave: defaultBalances.casual ?? 12,
                                lastLeaveReset: new Date().getFullYear()
                            };
                            console.log("Loaded leave balance from employees collection (admin default)");

                            // Optionally: create an initial doc in leaveBalances for tracking
                            await firebase.db.collection("leaveBalances").doc(employeeId).set(leaveBalanceData);
                        }
                        this.getView().setModel(new sap.ui.model.json.JSONModel(leaveBalanceData), "LeaveModel");
                        employeeData._docId = doc.id;

                        //  Populate form fields
                        this.byId("employeeid").setValue(employeeData.id);
                        this.byId("employeeName").setValue(employeeData.name);
                        this.byId("dept").setSelectedKey(employeeData.id);
                        this.byId("manager").setValue(employeeData.manager || "");
                        console.log("Employee Data:", employeeData);
                        //  Load leave balance
                        // await this.loadLeaveBalance(employeeData.id);

                        // Load department list
                        this.fetchDepartment();

                    });

            } catch (error) {
                console.error("Error initializing controller:", error);
                sap.m.MessageBox.error("Failed to load employee data");
            }
        },
        // async loadLeaveBalance(employeeId) {
        //     if (!employeeId) return;
        //     const docRef = firebase.db.collection('leaveBalances').doc(employeeId);
        //     // let docSnap = await docRef.get();
        //     docRef.onSnapshot(async (docSnap) => {
        //         const currentYear = new Date().getFullYear();
        //         let leaveBalance;

        //         if (!docSnap.exists) {
        //             leaveBalance = {
        //                 AnnualLeave: ANNUAL_PER_YEAR,
        //                 SickLeave: SICK_PER_YEAR,
        //                 PersonalLeave: PERSONAL_PER_YEAR,
        //                 lastLeaveReset: currentYear
        //             };
        //             await docRef.set(leaveBalance);
        //         } else {
        //             leaveBalance = docSnap.data();
        //             if (leaveBalance.lastLeaveReset !== currentYear) {
        //                 leaveBalance = {
        //                     AnnualLeave: ANNUAL_PER_YEAR,
        //                     SickLeave: SICK_PER_YEAR,
        //                     PersonalLeave: PERSONAL_PER_YEAR,
        //                     lastLeaveReset: currentYear
        //                 };
        //                 await docRef.set(leaveBalance);
        //             }
        //         }

        //         // Single model with canonical keys
        //         const leaveModel = new sap.ui.model.json.JSONModel(leaveBalance);
        //         this.getView().setModel(leaveModel, "LeaveModel");
        //     })
        // },
        async fetchDepartment() {
            try {
                //  from get() → onSnapshot()
                firebase.db.collection('employees')
                    .onSnapshot((deptSnapShot) => {
                        const fetchDept = deptSnapShot.docs.map(doc => {
                            return {
                                id: doc.id,
                                ...doc.data()
                            };
                        });

                        console.log("Departments:", fetchDept);

                        const oModel = new sap.ui.model.json.JSONModel({ employee: fetchDept });
                        this.getView().setModel(oModel, "Employees");
                    });
            } catch (error) {
                console.error("Error fetching departments: ", error);
            }
        },
        _calculateDays(startDate, endDate) {
            const start = new Date(startDate);
            const end = new Date(endDate);
            return Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
        },
        async onSubmit() {
            const view = this.getView();
            const now = new Date();
            const dd = String(now.getDate()).padStart(2, "0");
            const mm = String(now.getMonth() + 1).padStart(2, "0");
            const yy = String(now.getFullYear()).slice(-2);
            const today = `${dd}-${mm}-${yy}`;
            // 1. Get and validate form data
            const formData = this._getFormData();
            if (!this._validateForm(formData)) {
                MessageBox.warning("Please fill all required fields");
                return;
            }

            try {
                // 2. Calculate leave days
                const requestedDays = this._calculateDays(formData.startDate, formData.endDate);
                const leaveBalance = this.getView().getModel("LeaveModel").getData();

                // 3. Prepare leave request object
                const leaveRequest = {
                    employeeId: formData.id || this._employeeId, // <---- add this
                    ...formData,
                    requestedDays,
                    currentBalances: {
                        AnnualLeave: leaveBalance.AnnualLeave,
                        SickLeave: leaveBalance.SickLeave,
                        PersonalLeave: leaveBalance.PersonalLeave
                    },
                    timestamp: firebase.FieldValue.serverTimestamp(),
                    submittedAt: today
                };

                // 4. Get AI decision
                const aiDecision = await this._getAIDecision(leaveRequest, leaveRequest.employeeId);
                leaveRequest.status = aiDecision.status;
                leaveRequest.aiConfidence = aiDecision.confidence;

                leaveRequest.approval = (aiDecision.status === "Approved") ? "AI" : "Pending Approval";

                // 5. Save to Firestore
                const docRef = await firebase.db.collection("LeaveRequests").add(leaveRequest);

                // 6. Update balance if approved
                if (aiDecision.status === "Approved") {
                    await this._updateLeaveBalance(
                        formData.id,
                        formData.type,
                        requestedDays
                    );
                }

                // 7. Show result
                this._showDecisionResult(aiDecision.status);
            } catch (error) {
                console.error("Leave submission failed:", error);
                MessageBox.error("Failed to submit leave request");
            }
        },
        parseDateDDMMYY(dateStr) {
            // Input: "10/22/25" → dd/mm/yy
            const parts = dateStr.split("/"); // ["10","22","25"]
            if (parts.length !== 3) return null;

            const day = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10) - 1; // JS months are 0-based
            const year = 2000 + parseInt(parts[2], 10); // Assuming 21st century

            return new Date(year, month, day);
        },
        async _getAIDecision(leaveRequest) {
            try {
                // const user = firebase.auth.currentUser;
                // if (user) {

                //     const userDoc = await firebase.db.collection("users").doc(user.uid).get();
                //     const userData = userDoc.data();
                //     const userName = userData?.name;
                //     console.log("Logged in user:", userName);
                // }
                const employeeId = leaveRequest.employeeId;
                console.log(employeeId)
                const currentDate = new Date();
                const currentMonth = currentDate.getMonth();
                const currentYear = currentDate.getFullYear();
                const keyMap = { Annual: "AnnualLeave", Sick: "SickLeave", Personal: "PersonalLeave" };
                // 1️⃣ Fetch all leave requests by current user
                const snapshot = await firebase.db.collection("LeaveRequests")
                    .where("employeeId", "==", employeeId)
                    .get();

                let sickLeaveCount = 0;
                let personalLeaveCount = 0;
                let annualLeaveCount = 0;

                snapshot.forEach(doc => {
                    const data = doc.data();
                    // const leaveDate = data.requestDate ? new Date(data.requestDate) : null;
                      const leaveDate = data.startDate ? this.parseDateDDMMYY(data.startDate) : null;
                      console.log(leaveDate)

                    if (leaveDate && leaveDate.getMonth() === currentMonth && leaveDate.getFullYear() === currentYear) {
                        if (data.leaveType === "Sick" && data.status !== "Rejected") sickLeaveCount++;
                        if (data.leaveType === "Personal" && data.status !== "Rejected") personalLeaveCount++;
                        if (data.leaveType === "Annual" && data.status !== "Rejected") annualLeaveCount++;
                    }
                });

                // 2️⃣ Prepare AI input
                const aiInput = {
                    leaveType: leaveRequest.type,
                    currentBalance: leaveRequest.currentBalances[keyMap[leaveRequest.type]] || 0,
                    requestedDays: leaveRequest.requestedDays,
                    isEmergency: (leaveRequest.reason || "").toLowerCase().includes("emergency"),
                    hasProjectConflict: await this._checkProjectConflicts(leaveRequest),

                    // Attach monthly leave data
                    sickLeaveTakenThisMonth: sickLeaveCount,
                    personalLeaveTakenThisMonth: personalLeaveCount,
                    annualLeaveTakenThisMonth: annualLeaveCount
                };

                console.log(aiInput)

                // 3Rule 1: Block if project conflict
                if (aiInput.hasProjectConflict) {
                    return { status: "Rejected", confidence: "High" };
                }

                // 4Rule 2: Reject if exceeds balance
                if (aiInput.requestedDays > aiInput.currentBalance) {
                    return { status: "Rejected", confidence: "High", reason: "Exceeds monthly quota" };
                }

                // 5 Finally, run AI evaluation
                return await leaveAI.evaluate(aiInput);

            } catch (error) {
                console.error("AI evaluation failed, using fallback rules:", error);
                return this._fallbackDecision(leaveRequest);
            }
        },
        _fallbackDecision(leaveRequest) {
            // Simple rule-based fallback
            if (leaveRequest.reason.toLowerCase().includes("emergency")) {
                return {
                    status: leaveRequest.requestedDays <= 5 ? "Approved" : "Pending Admin Approval",
                    confidence: "Low"
                };
            }

            const hasEnoughBalance = leaveRequest.currentBalances[leaveRequest.type + "Leave"] >= leaveRequest.requestedDays;
            return {
                status: hasEnoughBalance ? "Approved" : "Rejected",
                confidence: "Medium"
            };
        },

        async _checkProjectConflicts(leaveRequest) {
            try {
                // Fetch project(s) for the employee's team or user
                const projectSnapshot = await firebase.db.collection("Project")
                    .where("team", "==", leaveRequest.teamlead || leaveRequest.team) // Adjust this based on your mapping
                    .get();

                if (projectSnapshot.empty) {
                    return false; // No project found, no conflict
                }

                const projects = projectSnapshot.docs.map(doc => doc.data());
                const leaveStart = new Date(leaveRequest.startDate);
                const leaveEnd = new Date(leaveRequest.endDate);

                for (let project of projects) {
                    const deadline = new Date(project.deadline);

                    // Check if leave overlaps with the deadline period
                    // Example: block leave if it falls within 5 days before deadline
                    const daysBeforeDeadline = (deadline - leaveEnd) / (1000 * 60 * 60 * 24);

                    if (daysBeforeDeadline <= 5 && daysBeforeDeadline >= -1) {
                        console.warn(`Leave overlaps with deadline for project: ${project.project}`);
                        return true; // Conflict found
                    }
                }

                return false; // No conflicts
            } catch (error) {
                console.error("Error checking project conflicts:", error);
                return false; // Fail safe
            }
        },
        async _getEmployeeDocRef(employeeId) {
            // helper: returns a DocumentReference for the employee doc
            let docRef = firebase.db.collection('employees').doc(employeeId);
            let docSnap = await docRef.get();
            if (!docSnap.exists) {
                const q = await firebase.db.collection('employees').where('id', '==', employeeId).limit(1).get();
                if (q.empty) throw new Error("Employee doc not found for id: " + employeeId);
                docRef = firebase.db.collection('employees').doc(q.docs[0].id);
            }
            return docRef;
        },



        // reflect in UI
        async _updateLeaveBalance(employeeId, leaveType, days) {
            const docRef = firebase.db.collection('leaveBalances').doc(employeeId);

            await firebase.db.runTransaction(async (tx) => {
                const snap = await tx.get(docRef);
                if (!snap.exists) throw new Error("leaveBalances doc missing for " + employeeId);
                console.log(employeeId)

                const data = snap.data();

                // Default balances if not set yet
                let annual = data.AnnualLeave ?? 36;
                let personal = data.PersonalLeave ?? 24;
                let sick = data.SickLeave ?? 12;

                // Deduct based on type
                if (leaveType === "Annual") {
                    annual -= days;
                } else if (leaveType === "Personal") {
                    personal -= days;
                    annual -= days; // also reduce annual
                } else if (leaveType === "Sick") {
                    sick -= days;
                    annual -= days; // also reduce annual
                }

                // Updated balances
                const updated = {
                    ...data,
                    AnnualLeave: annual,
                    PersonalLeave: personal,
                    SickLeave: sick
                };

                tx.set(docRef, updated);
            });
        },
        _showDecisionResult(status) {
            const messages = {
                "Approved": {
                    text: "Leave approved automatically",
                    type: "success"
                },
                "Pending Admin Approval": {
                    text: "Leave requires manual approval",
                    type: "information"
                },
                "Rejected": {
                    text: "Leave rejected based on policy",
                    type: "error"
                }
            };

            MessageBox[messages[status].type](messages[status].text);
        },

        _getFormData: function () {
            const view = this.getView();
            return {
                id: view.byId("employeeid").getValue(),
                name: view.byId("employeeName").getValue(),
                type: view.byId("type").getSelectedKey(),
                startDate: view.byId("startdate").getValue(),
                endDate: view.byId("enddate").getValue(),
                teamlead: view.byId("manager").getValue(),
                reason: view.byId("message").getValue()
            };
        },

        _validateForm: function (formData) {
            return Object.values(formData).every(field => field);
        },
    })
})