sap.ui.define([
    "sap/employeeapp/firebaseConfig"
], function (firebase) {
    "use strict";

    // Use global TensorFlow reference
    const tf = window.tf;
    if (!tf) {
        console.error("TensorFlow.js not loaded. Please include the script in index.html");
        throw new Error("TensorFlow.js not available");
    }

    return {
        _model: null,
        _isInitialized: false,

        /**
         * Initialize the AI model (call this first)
         * @returns {Promise<boolean>} True if initialization succeeded
         */
        isModelLoaded: function () {
            return this._isInitialized && this._model !== null;
        },
        init: async function () {
            try {
                if (this._isInitialized) return true;

                // 1. Check TensorFlow availability
                if (!tf || !tf.sequential) {
                    throw new Error("TensorFlow.js not properly loaded");
                }

                // 2. Create or load model
                this._model = await this._createOrLoadModel();
                this._isInitialized = true;
                return true;

            } catch (error) {
                console.error("AI initialization failed:", error);
                this._isInitialized = false;
                return false;
            }
        },

        /**
         * Evaluate a leave request
         * @param {object} requestData - Leave request details
         * @returns {Promise<{status: string, confidence: number}>} Decision object
         */
        evaluate: async function (requestData) {
            if (!this._isInitialized) {
                console.warn("AI not initialized, using fallback rules");
                return this._fallbackRules(requestData);
            }

            try {
                const inputTensor = this._prepareInput(requestData);
                const prediction = await this._model.predict(inputTensor).data();
                tf.dispose(inputTensor);

                const confidence = prediction[0];
                console.log("Raw AI confidence:", confidence);

                const status = this._applyBusinessRules(confidence, requestData);
                console.log("Final decision:", status, "for", requestData);

                return {
                    status: status,
                    confidence: confidence,
                    isAIDecision: true
                };
            } catch (error) {
                console.error("AI evaluation failed:", error);
                return this._fallbackRules(requestData);
            }
        },

        // --------------------------
        // PRIVATE METHODS
        // --------------------------

        _createOrLoadModel: async function () {
            try {
                // Try loading from Firebase Storage
                const modelUrl = await firebase.storage
                    .ref('aiModels/leaveApprovalModel/model.json')
                    .getDownloadURL();
                //fetching the model stored in firebase 
                const model = await tf.loadLayersModel(modelUrl);
                // tf.loadLayersModel(modelUrl) reads the JSON + weights from that URL and restores your trained model into memory.
                console.log("Loaded pre-trained model");
                return model;

            } catch (error) {
                console.log("Creating new model instance");
                return this._createNewModel();
            }
        },

        _createNewModel: function () {
            const model = tf.sequential();

            // Input layer
            model.add(tf.layers.dense({
                units: 12,
                inputShape: [8],
                activation: 'relu',
                kernelInitializer: 'heNormal'
            }));
            // units- Node.of neurons products more no of patterns

            // Hidden layer
            model.add(tf.layers.dense({
                units: 8,
                activation: 'relu'
            }));

            // Output layer
            model.add(tf.layers.dense({
                units: 1,
                activation: 'sigmoid'
            }));

            // Compile with class weighting for imbalanced data
            model.compile({
                optimizer: tf.train.adam(0.001),
                loss: 'binaryCrossentropy',
                metrics: ['accuracy']
            });

            return model;
        },

        _prepareInput: function (requestData) {
            return tf.tensor2d([[
                requestData.leaveType === "Annual" ? 1 : 0,
                requestData.leaveType === "Sick" ? 1 : 0,
                requestData.leaveType === "Personal" ? 1 : 0,
                Math.min(requestData.requestedDays / 30, 1),
                requestData.currentBalance / 30,
                requestData.isEmergency ? 1 : 0,
                requestData.requestedDays <= 3 ? 1 : 0,                  // isShortLeave
                (requestData.currentBalance - requestData.requestedDays) / 30 // New feature: remaining balance
            ]]);
        },
        // _applyBusinessRules: function (confidence, requestData) {
        //     // 1. Emergency override
        //     if (requestData.isEmergency && confidence > 0.3 && requestData.requestedDays <= 3) {
        //         return "Approved";
        //     }

        //     // 2. Type-specific thresholds
        //     const leaveQuota = {
        //         Annual: 13,
        //         Sick: 12,
        //         Casual: 24
        //     };

        //     const thresholds = {
        //         Annual: requestData.currentBalance / leaveQuota.Annual,
        //         Sick: requestData.currentBalance / leaveQuota.Sick,
        //         Casual: requestData.currentBalance / leaveQuota.Casual
        //     };

        //     // 3. Balance adjustment
        //     // const balanceRatio = requestData.currentBalance / requestData.requestedDays;
        //     // const adjustedConfidence = balanceRatio < 1 ?
        //     //     confidence * balanceRatio :
        //     //     confidence;
        //     const balanceRatio = requestData.currentBalance / requestData.requestedDays;
        //     const adjustedConfidence = balanceRatio < 1 ?
        //         confidence * balanceRatio :
        //         confidence;

        //     // 4. Final decision
        //     return adjustedConfidence >= thresholds[requestData.leaveType] ?
        //         "Approved" :
        //         balanceRatio > 0.8 ? "Pending Admin Approval" : "Rejected";
        // },
        _applyBusinessRules: function (confidence, requestData) {
            // 0. Hard check for project deadline conflict
            if (requestData.hasProjectConflict) {
                return "Rejected";
            }

            // 1. Emergency override - more lenient
            if (requestData.isEmergency) {
                return requestData.requestedDays <= 5 ? "Approved" : "Pending Admin Approval";
            }
            if (requestData.leaveType === "Sick") {
                if (requestData.sickLeaveTakenThisMonth >= 1) {
                    // Already used 1 sick leave this month → send for admin approval
                    return "Pending Admin Approval";
                } else if (requestData.requestedDays > 1) {
                    return "Pending Admin Approval"
                }
            }
            if (requestData.leaveType === "Annual") {
                if (requestData.currentBalance >= requestData.requestedDays && requestData.requestedDays <= 7 && !requestData.hasProjectConflict) {
                    return "Approved"
                } else {
                    return "Pending Admin Approval"
                }
            }
            if (requestData.leaveType === "Personal") {
                if (requestData.personalLeaveTakenThisMonth >= 1) {
                    // Already used 1 sick leave this month → send for admin approval
                    return "Pending Admin Approval";
                } else if (requestData.requestedDays > 1) {
                    return "Pending Admin Approval"
                }
            }
            // 2. Type-specific minimum approval thresholds
            const minThresholds = {
                Annual: 0.6,  // 60% confidence for annual leave
                Sick: 0.5,    // 50% confidence for sick leave
                Casual: 0.7   // 70% confidence for casual leave
            };
            // leave less than the leave policy of current month
            if (requestData.leaveType === "Sick" && requestData.sickLeaveTakenThisMonth >= 1) {
                return "Pending Admin Approval";
            }

            if (requestData.leaveType === "Personal" && requestData.personalLeaveTakenThisMonth >= 1) {
                return "Pending Admin Approval";
            }

            if (requestData.leaveType == "Annual" && requestData.annualLeaveTakenThisMonth >= 4) {
                return "Pending Admin Approval"
            }

            // 3. Balance sufficiency check
            const hasSufficientBalance = requestData.currentBalance >= requestData.requestedDays;

            // 4. For small leave requests (≤3 days), be more lenient
            if (requestData.requestedDays <= 3 && hasSufficientBalance) {
                return confidence > 0.4 ? "Approved" : "Pending Admin Approval";
            }

            // 5. Standard evaluation
            if (!hasSufficientBalance) {
                return "Rejected";
            }

            // 6. Final decision based on confidence
            return confidence >= minThresholds[requestData.leaveType]
                ? "Approved"
                : confidence > 0.3 ? "Pending Admin Approval" : "Rejected";
        },
        _fallbackRules: function (requestData) {
            if (requestData.leaveType === "Sick" && requestData.sickLeaveTakenThisMonth >= 1) {
                return { status: "Pending Admin Approval", confidence: 0.5 };
            }
            if (requestData.leaveType === "Personal" && requestData.personalLeaveTakenThisMonth >= 1) {
                return { status: "Pending Admin Approval", confidence: 0.5 };
            }
            if (requestData.leaveType === "Annual" && requestData.annualLeaveTakenThisMonth >= 4) {
                return { status: "Pending Admin Approval", confidence: 0.5 };
            }
            return {
                status: this._basicRuleEvaluation(requestData),
                confidence: 0.5,
                isAIDecision: false

            };
        },
        _basicRuleEvaluation: function (requestData) {
            if (requestData.isEmergency) {
                return requestData.requestedDays <= 5 ?
                    "Approved" :
                    "Pending Admin Approval";
            }

            const hasSufficientBalance = requestData.currentBalance >= requestData.requestedDays;

            if (!hasSufficientBalance) return "Rejected";

            return requestData.requestedDays > 10 ?
                "Pending Admin Approval" :
                "Approved";
        },

        /**
         * Optional: Train the model with new data
         */
        train: async function (trainingData) {
            if (!this._isInitialized) await this.init();

            try {
                const { features, labels } = this._prepareTrainingData(trainingData);

                await this._model.fit(
                    tf.tensor2d(features),
                    tf.tensor1d(labels),
                    {
                        epochs: 30,
                        batchSize: 8,
                        validationSplit: 0.2,
                        callbacks: {
                            onEpochEnd: (epoch, logs) => {
                                console.log(`Epoch ${epoch}: loss = ${logs.loss}`);
                            }
                        }
                    }
                );

                // Optional: Save the updated model
                await this._saveModel();

                return true;
            } catch (error) {
                console.error("Training failed:", error);
                return false;
            }
        },

        _prepareTrainingData: function (rawData) {
            // Implement your data preparation logic
            // Return {features: [], labels: []}
        },
        async _trainModelWithHistoricalData() {
            try {
                const snapshot = await firebase.db.collection("LeaveRequests")
                    .where("status", "in", ["Approved", "Rejected"])
                    .limit(500)  // Increase sample size
                    .get();

                const trainingData = snapshot.docs.map(doc => {
                    const data = doc.data();
                    return {
                        input: [
                            data.type === "Annual" ? 1 : 0,
                            data.type === "Sick" ? 1 : 0,
                            data.type === "Personal" ? 1 : 0,
                            Math.min(data.requestedDays / 30, 1), // Normalized days
                            data.currentBalances ?
                                (data.currentBalances[data.type + "Leave"] || 0) / 30 : 0, // Normalized balance
                            data.reason.toLowerCase().includes("emergency") ? 1 : 0
                        ],
                        output: data.status === "Approved" ? 1 : 0
                    };
                });

                if (trainingData.length > 0) {
                    await leaveAI.trainModel(trainingData);
                }
            } catch (error) {
                console.error("Training failed:", error);
            }
        },

        _saveModel: async function () {
            // Implement model saving to Firebase Storage
        }
    };
});