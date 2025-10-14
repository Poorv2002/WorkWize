sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "sap/m/MessageToast",
  // "../formatter",
  "sap/employeeapp/firebaseConfig",
], function (Controller, JSONModel, MessageToast, FirebaseConfig) {
  "useStrict"
  return Controller.extend('sap.employeeapp.controller.CustomerProjects', {
    formatter: {
    statusColor: function(sStatus) {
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
  statusClass: function(sStatus) {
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
      this.oModel = new JSONModel({ Project: [] });
      this.getView().setModel(this.oModel, "Project");
      this.kpiModel = new JSONModel({
        total: 0,
        active: 0,
        completed: 0,
        teams: 0
      });
      // this.getView().setModel(this.kpiModel, "KPI");
      // this.kpiModel.setProperty("/total", 9);
      // this.kpiModel.setProperty("/active", 5);
      // this.kpiModel.setProperty("/completed", 3);
      // this.kpiModel.setProperty("/teams", 2);
      // this.kpiModel.setProperty("/total", 9);
      // MessageToast.show("Total from model: " + this.kpiModel.getProperty("/total")); // ✅ Should show 9

      this.fetchData();
    },
    generateTeamTrackingData: async function () {
      const projectSnapshot = await FirebaseConfig.db.collection("Project").get();

      const teamMap = {};

      projectSnapshot.forEach(doc => {
        const data = doc.data();
        const team = data.team;
        const project = data.project;
        const status = data.status;
        const manager=data.manager;
        const deadline = data.deadline;

        if (!teamMap[team]) {
          teamMap[team] = {
            team: team,
            currentProjects: [],
            completedProjects: [],
            pendingProjects: [],
            nextDeliverable: ""
          };
        }

        if (status === "completed") {
          teamMap[team].completedProjects.push(project);
        } else if (status === "pending") {
          teamMap[team].pendingProjects.push(project);
        }
        else {
          teamMap[team].currentProjects.push(project);
          teamMap[team].nextDeliverable = deadline; // optional: choose earliest deadline logic
        }
        // Always keep the earliest deadline
        if (
          deadline &&
          (!teamMap[team].nextDeliverable ||
            new Date(deadline) < new Date(teamMap[team].nextDeliverable))
        ) {
          teamMap[team].nextDeliverable = deadline;
        }
      });


      // Now store this data into Firebase under TeamProjectsTracking
      const teamProjectsRef = FirebaseConfig.db.collection("TeamProjectsTracking");

      // Firestore batch for speed and atomicity
      const batch = FirebaseConfig.db.batch();

      Object.values(teamMap).forEach(teamObj => {
        // Use team name as the document ID
        const docRef = teamProjectsRef.doc(teamObj.team);
        batch.set(docRef, teamObj);
      });

      await batch.commit();

      MessageToast.show("Team & Project Tracking data updated!");
    },
    async onSubmitProject() {
      //get details of employee to be added in db using id 
      const data = {
        id: this.getView().byId("Id").getValue(),
        EmployeeName:this.getView().byId("employee").getValue(),
        customer: this.getView().byId("newCus").getValue(),
        project: this.getView().byId("newProj").getValue(),
        // completedProject: this.getView().byId("oldProj").getValue(),
        // upcomingProject: this.getView().byId("upcomingProj").getValue(),
        team: this.getView().byId("newTeam").getValue(),
        manager:this.getView().byId("projectmanager").getValue(),
        deadline: this.getView().byId("deadLine").getValue(),
        status: this.getView().byId("status").getValue(),
      }
      try {
        // add the details into db
        await FirebaseConfig.db.collection("Project").add(data); const status = this.getView().byId("status").getValue();
        if (!["completed", "current", "active", "pending","planning"].includes(status.toLowerCase())) {
          MessageToast.show("Invalid status value!");
          return;
        }
        console.log(data);
        MessageToast.show("Data are inserted in DB successfully!", {
          duration: 3000,
          at: "center center" // ✅ SAP UI5-approved value
        });
        this.onCloseProject();
        //wait for fetch data func and display in table 
        await this.fetchData();
        await this.generateTeamTrackingData();
      } catch {
        MessageToast.show("Error adding Project!");
        console.log(data)
      }
    },
    fetchData: async function () {
      const querySnapshot = await FirebaseConfig.db.collection("Project").get();
      const Projects = [];
      let total = 0;
      let active = 0;
      let completed = 0;
      const teamSet = new Set();
      querySnapshot.forEach(doc => {
        const data = doc.data()
        Projects.push(doc.data());
        total++
        const status = (data.status || "").toLowerCase();
        if (status == "active" || status == "current") active++;
        if (status == "completed") completed++
        if (data.team) teamSet.add(data.team)
      });
      this.oModel.setProperty("/Projects", Projects);
      this.oModel.setProperty("/KPI", {
        total: total,
        active: active,
        completed: completed,
        teams: teamSet.size
      });

      // this.kpiModel.setProperty("/total", total);
      // this.kpiModel.setProperty("/active", active);
      // this.kpiModel.setProperty("/completed", completed);
      // this.kpiModel.setProperty("/teams", teamSet.size);

      // this.getView().getModel("KPI").refresh(true);
      console.log("KPI Values:", {
        total: total,
        active: active,
        completed: completed,
        teams: teamSet.size
      });
    },
    onAddProject() {

      this.getView().byId("Id").setValue("");
      this.getView().byId("employee").setValue("")
      this.getView().byId("newCus").setValue("");
      this.getView().byId("newProj").setValue("");
      // this.getView().byId("oldProj").setValue(),
      // this.getView().byId("upcomingProj").setValue()
      this.getView().byId("newTeam").setValue("");
      this.getView().byId("projectmanager").setValue("");
      this.getView().byId("deadLine").setValue("");
      this.getView().byId("status").setValue("");
      this.byId("addDialog").open();
    },
    onCloseProject() {
      this.byId("addDialog").close();
    }, onDeleteProject: async function (oEvent) {
      const oButton = oEvent.getSource()
      const customerId = oButton.getCustomData()[0].getValue();
      try {
        const querySnapshot = await FirebaseConfig.db.collection("Project").where("id", "==", customerId).get()
        if (!querySnapshot.empty) {
          // Delete matching document
          await querySnapshot.forEach(async (doc) => {
            await FirebaseConfig.db.collection("Project").doc(doc.id).delete();
          });
          MessageToast.show("Project deleted successfully");
          await this.fetchData(); // refresh table
        } else {
          MessageToast.show("Project not found ");
        }
      } catch (error) {
        MessageToast.show("Error deleting employee ");
        console.error("Firebase delete error:", error);
      }
    }

  })
})