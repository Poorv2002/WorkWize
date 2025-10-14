sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "sap/employeeapp/firebaseConfig",
  "sap/m/MessageToast"
], (Controller, JSONModel, firebase, MessageToast) => {
  "use strict"
  return Controller.extend('sap.employeeapp.controller.Employee.Timesheet', {
    onInit: function () {
      const auth = firebase.auth;

      auth.onAuthStateChanged((user) => {
        if (user) {
          // ✅ user is available even after refresh
          this._loadSubmittedTimesheets(user.uid);
          this._filterChange();
          this._fetchEmployee();
        } else {
          sap.m.MessageToast.show("User not logged in.");
        }
      })
    },
    _filterChange: async function () {
      try {
        firebase.db.collection("Project").onSnapshot((projectSnapshot) => {
          const aProjects = projectSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));

        console.log("Fetched Projects:", aProjects);

        const oModel = new sap.ui.model.json.JSONModel({ project: aProjects });
        this.getView().setModel(oModel, "Project");

        });

      } catch (error) {
        console.error("Error fetching projects: ", error);
      }
    },
    _fetchEmployee: async function () {
      try {
          firebase.db.collection('employees').onSnapshot((roleSnapShot) => {
          const fetchRole = roleSnapShot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));

          console.log("Employees (live):", fetchRole);

          const bModel = new sap.ui.model.json.JSONModel({ employee: fetchRole });
          this.getView().setModel(bModel, "Employees");
        });
      } catch (error) {
        console.error("Error fetching projects: ", error);

      }

    },
    onSubmitTimesheet: async function () {
      const oTimesheetRows = this.byId("timesheetRows");
      const aRows = oTimesheetRows.getItems(); // HBoxes
      const db = firebase.db; // Firebase DB reference
      const oDatePicker = this.byId("datePicker");
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yy = String(now.getFullYear()).slice(-2);
      const submittedAt = `${dd}-${mm}-${yy}`;

      const auth = firebase.auth;
      const user = auth.currentUser;

      if (!user) {
        MessageToast.show("User not logged in.");
        return;
      }
      const uid = user.uid;
      let employeeName = "";

      try {
        const snapshot = await db.collection("employees").where("uid", "==", uid).get();
        if (!snapshot.empty) {
          const employeeDoc = snapshot.docs[0];
          employeeName = employeeDoc.data().name;
        } else {
          MessageToast.show("Employee profile not found.");
          return;
        }
      } catch (error) {
        console.error("Error fetching employee name:", error);
        MessageToast.show("Could not fetch employee info.");
        return;
      }

      for (let i = 0; i < aRows.length; i++) {
        const oRow = aRows[i];                 // HBox
        const aHBoxChildren = oRow.getItems(); // Button + VBoxes
        const aVBoxItems = aHBoxChildren.slice(1); // skip first Button (close)

        // Access inputs/combos safely
        const oProjectCombo = aVBoxItems[0].getItems()[1]; // Project ComboBox
        const oRoleCombo = aVBoxItems[1].getItems()[1];    // Role ComboBox
        const oActivityInput = aVBoxItems[2].getItems()[1];// Activity Input

        const oWeekdayInputs = aVBoxItems.slice(3).map(vBox => vBox.getItems()[1]); // Mon-Sun Inputs

        // Validation
        const selectedProjectItem = oProjectCombo.getSelectedItem();
        const selectedRoleItem = oRoleCombo.getSelectedItem();
        const activityValue = oActivityInput.getValue();

        if (!selectedProjectItem || !selectedRoleItem || !activityValue) {
          MessageToast.show("Please fill project, role, and activity.");
          return;
        }

        const hours = oWeekdayInputs.map(input => parseFloat(input.getValue()) || 0);
        const hasHours = hours.some(h => h > 0);
        if (!hasHours) {
          MessageToast.show("Enter working hours for at least one day.");
          return;
        }

        // Timesheet calculations
        const totalHours = hours.slice(0, 5).reduce((acc, val) => acc + val, 0); // Mon-Fri
        const hoursWorked = hours.reduce((acc, val) => acc + val, 0);           // Mon-Sun
        const overtimeHours = totalHours > 40 ? totalHours - 40 : 0;

        const data = {
          employeeName: employeeName,
          projectId: oProjectCombo.getSelectedKey() || "",
          projectName: selectedProjectItem ? selectedProjectItem.getText() : "",
          roleId: oRoleCombo.getSelectedKey() || "",
          roleName: selectedRoleItem ? selectedRoleItem.getText() : "",
          activity: activityValue || "",
          time: {
            totalHours: totalHours.toFixed(2),
            hoursWorked: hoursWorked.toFixed(2),
            overtimeHours: overtimeHours.toFixed(2)
          },
          submittedAt: submittedAt,
          status: "Pending",
        };

        try {
          await db.collection("Timesheet").add(data);
        } catch (error) {
          console.error("Failed to save row to Firebase:", error);
          MessageToast.show("Error saving data. Try again.");
          return;
        }
      }

      MessageToast.show("Timesheet submitted successfully.");
      this.onCloseButton(); // Close rows or reset form
    },
    onAddRow: function () {
      const oView = this.getView();
      const oTimesheetRows = oView.byId("timesheetRows");

      // Create a new HBox row
      const oNewRow = new sap.m.HBox({
        justifyContent: "Start",
        alignItems: "Center",
        width: "100%"
      }).addStyleClass("sapUiTinyMargin sretchItems")
      // bind(this) is important so that the handler has the right controller context.
      const oButton = new sap.m.VBox({
        items: [
          new sap.m.Button({
            icon: "sap-icon://sys-minus",
            press: this.onCloseButton.bind(this)
          })
        ]
      }).addStyleClass("sapUiTinyMarginEnd")

      // Create VBox for Project
      // Create VBox for Project
      const oProjectVBox = new sap.m.VBox({
        items: [
          new sap.m.Text({ text: "Project" }),
          new sap.m.ComboBox({
            placeholder: "Select Project",
            items: {
              path: 'Project>/project',
              template: new sap.ui.core.Item({
                key: "{Project>id}",
                text: "{Project>project}"
              })
            }
          })
        ]
      }).addStyleClass("fieldBox");

      // Create VBox for Role
      const oRoleVBox = new sap.m.VBox({
        items: [
          new sap.m.Text({ text: "Role" }),
          new sap.m.ComboBox({
            placeholder: "Enter role",
            items: {
              path: 'Employees>/employee',
              template: new sap.ui.core.Item({
                key: "{Employees>id}",
                text: "{Employees>role}"
              })

            }

          })
        ]
      }).addStyleClass("fieldBox");
      // Create VBox for Activity
      const oActionVBox = new sap.m.VBox({
        items: [
          new sap.m.Text({ text: "Action" }),
          new sap.m.Input({ placeholder: "Enter activity" })
        ]
      }).addStyleClass("fieldBox wideField");

      //add every vbox in hbox
      oNewRow.addItem(oButton);
      oNewRow.addItem(oProjectVBox);
      oNewRow.addItem(oRoleVBox);
      oNewRow.addItem(oActionVBox);

      // Create VBox for each weekday
      // Create VBox for each weekday
      const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      days.forEach((day, i) => {
        const oDayVBox = new sap.m.VBox({
          items: [
            new sap.m.Label({ text: day }).addStyleClass("sapUiTinyMarginBottom"), // label like in view
            new sap.m.Input({
              placeholder: "0.00",
              type: sap.m.InputType.Number
            })
              .addStyleClass("dayBox") // same as in view XML
              .addStyleClass(day === "Sat" || day === "Sun" ? "weekendInput" : "workInput") // weekend vs workday
          ]
        }).addStyleClass("sapUiSmallMarginBegin");
        oNewRow.addItem(oDayVBox);
      });
      // Add this new row into the parent container
      oTimesheetRows.addItem(oNewRow);
    },
    //func to display timesheet in comments table
      _loadSubmittedTimesheets: function (uid) {
      const db = firebase.db;

      try {
        // First listen to employee info
        db.collection("employees").where("uid", "==", uid)
          .onSnapshot((snapshot) => {
            if (snapshot.empty) {
              sap.m.MessageToast.show("Employee profile not found.");
              return;
            }

            const employeeDoc = snapshot.docs[0];
            const employeeName = employeeDoc.data().name;
            console.log("Listening timesheets for:", employeeName);

            // Now listen to this employee's timesheets
            db.collection("Timesheet")
              .where("employeeName", "==", employeeName)
              .orderBy("submittedAt", "desc")
              .onSnapshot((timesheetSnap) => {
                const aTimesheets = timesheetSnap.docs.map(doc => ({
                  id: doc.id,
                  ...doc.data()
                }));

                const oModel = new sap.ui.model.json.JSONModel({ timesheet: aTimesheets });
                this.getView().setModel(oModel, "Timesheet");
              });
          });

      } catch (error) {
        console.error("Error loading timesheets:", error);
        sap.m.MessageToast.show("Could not load timesheet data.");
      }
    },
    onAfterRendering: function () {
      const oComboBox = this.byId("fetchProject");
      if (oComboBox) {
        const items = oComboBox.getItems();
        items.forEach(item => console.log("items", item.getValue()));
      }
    },
    onCloseButton: function (oEvent) {
      // Get the VBox that holds all the timesheet rows
      const oTimesheetRows = this.byId("timesheetRows");

      // Remove all items inside VBox
      if (oTimesheetRows) {
        oTimesheetRows.removeAllItems();
      }
    },
    onDownloadTimesheet: function () {
      // Access jsPDF
      const { jsPDF } = window.jspdf;

      // Get Timesheet model data
      const oModel = this.getView().getModel("Timesheet");
      const aData = oModel.getProperty("/timesheet");

      // Filter only approved rows
      const aApproved = aData.filter(item => item.status === "Approved");

      if (aApproved.length === 0) {
        sap.m.MessageToast.show("No approved timesheets to download");
        return;
      }

      // Create PDF
      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text("Approved Timesheet Report", 14, 20);

      // Prepare table data
      const tableData = aApproved.map(item => [
        item.submittedAt || "",
        item.projectName || "",
        item.roleName || "",
        item.activity || "",
        String(item.time?.totalHours || "")
      ]);

      // AutoTable plugin
      doc.autoTable({
        startY: 30,
        head: [['Date', 'Project Task', 'Role', 'Activity', 'Hours']],
        body: tableData,
        styles: { fontSize: 10, cellWidth: 'wrap' },
        columnStyles: {
          0: { cellWidth: 30 },  // Date
          1: { cellWidth: 50 },  // Project Task
          2: { cellWidth: 35 },  // Role
          3: { cellWidth: 45 },  // Activity
          4: { cellWidth: 20 }   // Hours
        }
      });

      // Save PDF
      doc.save("Approved_Timesheet.pdf");
    },
    refreshDate: function () {
      this.byId("datePicker").setValue("")
    }

  }

  )

})