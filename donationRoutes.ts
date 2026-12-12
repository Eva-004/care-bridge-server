
import { Router } from "express";
import axios from "axios";
import { ObjectId } from "mongodb";

export default function donationRoutes(db: any) {
    const router = Router();

    const helpCategories = db.collection("helpCategories");
    const donations = db.collection("donations");
    const payments = db.collection("payments");
    const helpRequests = db.collection("helpRequests");
    const pendingTransactions = db.collection("pendingTransactions");

    const sslBaseUrl = process.env.SSL_BASE_URL;

    const indexesReady = Promise.all([
        pendingTransactions.createIndex({ tranId: 1 }, { unique: true }),
        donations.createIndex({ tranId: 1 }, { unique: true, sparse: true }),
        payments.createIndex({ tranId: 1 }, { unique: true, sparse: true }),
    ]);

    
    const saveSuccessfulPayment = async (pending: any, data: any, valId: string) => {
        const now = new Date();

        let donation = await donations.findOne({ tranId: pending.tranId });

        if (!donation) {
            try {
                const result = await donations.insertOne({
                    name: pending.name,
                    category: pending.category,
                    purpose: pending.purpose,
                    amount: pending.amount,
                    email: pending.email,
                    phone: pending.phone,
                    helpSeekerId: pending.helpSeekerId,
                    helpSeekerName: pending.helpSeekerName,
                    tranId: pending.tranId,
                    createdAt: pending.createdAt,
                });

                donation = {
                    _id: result.insertedId,
                    tranId: pending.tranId,
                };
            } catch (error: any) {
                if (error.code !== 11000) throw error;

                donation = await donations.findOne({ tranId: pending.tranId });

                if (!donation) throw error;
            }
        }

        await payments.updateOne(
            { tranId: pending.tranId },
            {
                $set: {
                    donationId: donation._id,
                    tranId: pending.tranId,
                    amount: pending.amount,
                    currency: "BDT",
                    status: "SUCCESS",
                    paymentMethod: data.card_type || null,
                    valId,
                    bankTranId: data.bank_tran_id || null,
                    updatedAt: now,
                },
                $setOnInsert: {
                    createdAt: pending.createdAt,
                },
            },
            { upsert: true }
        );

        await pendingTransactions.deleteOne({ tranId: pending.tranId });

        return donation;
    };

    router.post("/donations", async (req: any, res: any) => {
        let tranId: string | null = null;

        try {
            await indexesReady;

            const { name, category, purpose, amount, email, phone, helpSeekerId } = req.body;
            const donationAmount = Number(amount);

            if (!name || !amount || !email || !phone) {
                return res.status(400).json({ message: "All required fields are needed" });
            }

            if (!category && !helpSeekerId) {
                return res.status(400).json({ message: "Donation category is required" });
            }

            if (!Number.isFinite(donationAmount) || donationAmount < 10 || donationAmount > 500000) {
                return res.status(400).json({ message: "Invalid donation amount" });
            }

            if (category) {
                if (!ObjectId.isValid(category)) {
                    return res.status(400).json({ message: "Invalid category ID" });
                }

                const categoryInfo = await helpCategories.findOne({
                    _id: new ObjectId(category),
                });

                if (!categoryInfo) {
                    return res.status(404).json({ message: "Category not found" });
                }
            }

            let helpSeeker = null;

            if (helpSeekerId) {
                if (!ObjectId.isValid(helpSeekerId)) {
                    return res.status(400).json({ message: "Invalid help seeker ID" });
                }

                helpSeeker = await helpRequests.findOne({
                    _id: new ObjectId(helpSeekerId),
                });

                if (!helpSeeker) {
                    return res.status(404).json({ message: "Help seeker not found" });
                }
            }

            const storeId = process.env.SSLCOMMERZ_STORE_ID;
            const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;
            const serverUrl = process.env.SERVER_URL;

            if (!sslBaseUrl || !storeId || !storePassword || !serverUrl) {
                return res.status(500).json({ message: "Payment configuration is missing" });
            }

            tranId = `CB-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
            const now = new Date();

            
            const pending = await pendingTransactions.insertOne({
                tranId,
                name,
                category: category || null,
                purpose: purpose || "",
                amount: donationAmount,
                email,
                phone,
                helpSeekerId: helpSeeker?._id.toString() || null,
                helpSeekerName: helpSeeker?.name || null,
                createdAt: now,
            });

            const paymentData = new URLSearchParams({
                store_id: storeId,
                store_passwd: storePassword,
                total_amount: donationAmount.toFixed(2),
                currency: "BDT",
                tran_id: tranId,
                success_url: `${serverUrl}/payment/success`,
                fail_url: `${serverUrl}/payment/fail`,
                cancel_url: `${serverUrl}/payment/cancel`,
                ipn_url: `${serverUrl}/payment/ipn`,
                cus_name: name,
                cus_email: email,
                cus_phone: phone,
                cus_add1: "Bangladesh",
                cus_city: "Sylhet",
                cus_postcode: "3100",
                cus_country: "Bangladesh",
                shipping_method: "NO",
                product_name: "Donation",
                product_category: "Donation",
                product_profile: "non-physical-goods",
            });

            const response = await axios.post(
                `${sslBaseUrl}/gwprocess/v4/api.php`,
                paymentData,
                {
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                }
            );

            if (response.data.status !== "SUCCESS" || !response.data.GatewayPageURL) {
                await pendingTransactions.deleteOne({ _id: pending.insertedId });

                return res.status(400).json({ message: "Payment session creation failed" });
            }

            await pendingTransactions.updateOne(
                { _id: pending.insertedId },
                {
                    $set: {
                        gatewayUrl: response.data.GatewayPageURL,
                        sessionKey: response.data.sessionkey,
                    },
                }
            );

            return res.status(201).json({
                success: true,
                message: "Payment session created",
                donationId: pending.insertedId,
                tranId,
                gatewayUrl: response.data.GatewayPageURL,
            });

        } catch (error) {
            if (tranId) {
                await pendingTransactions.deleteOne({ tranId }).catch(() => {});
            }

            console.error(
                "Donation API Error:",
                error instanceof Error ? error.message : "Unknown error"
            );

            return res.status(500).json({
                success: false,
                message: "Failed to process donation",
                error: error instanceof Error ? error.message : String(error),
            });
        }
    });

    const validatePayment = async (tranId: string, valId: string) => {
        const pending = await pendingTransactions.findOne({ tranId });

        if (!pending) return null;

        const response = await axios.get(
            `${sslBaseUrl}/validator/api/validationserverAPI.php`,
            {
                params: {
                    val_id: valId,
                    store_id: process.env.SSLCOMMERZ_STORE_ID,
                    store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD,
                    v: 1,
                    format: "json",
                },
            }
        );

        const data = response.data;

        if (
            !["VALID", "VALIDATED"].includes(data.status) ||
            data.tran_id !== tranId ||
            Number(data.amount) !== Number(pending.amount) ||
            String(data.currency).toUpperCase() !== "BDT"
        ) {
            return null;
        }

        return { pending, data };
    };

    router.post("/payment/success", async (req: any, res: any) => {
        try {
            const { tran_id, val_id } = req.body;

            if (!tran_id || !val_id) {
                return res.status(400).json({ message: "Invalid payment information" });
            }

            await indexesReady;

            const result = await validatePayment(tran_id, val_id);

            if (!result) {
                return res.status(400).json({ message: "Payment validation failed" });
            }

            await saveSuccessfulPayment(result.pending, result.data, val_id);

            return res.redirect(
                303,
                `${process.env.CLIENT_URL}/donate/success?tranId=${encodeURIComponent(tran_id)}`
            );

        } catch (error) {
            console.error(
                "Payment success error:",
                error instanceof Error ? error.message : "Unknown error"
            );

            return res.status(500).json({ message: "Payment validation failed" });
        }
    });

    const updatePaymentStatus = async (req: any, res: any, status: string) => {
        try {
            const { tran_id } = req.body;

            if (!tran_id) {
                return res.status(400).json({ message: "Invalid transaction ID" });
            }

            // Remove temporary data. Permanent collections remain untouched.
            const result = await pendingTransactions.deleteOne({ tranId: tran_id });

            return res.json({
                success: true,
                message: result.deletedCount
                    ? `Payment marked as ${status.toLowerCase()}`
                    : "Payment already processed or not found",
            });

        } catch (error) {
            console.error("Payment status update error:", error);

            return res.status(500).json({ message: "Payment status update failed" });
        }
    };

    router.post("/payment/fail", (req: any, res: any) =>
        updatePaymentStatus(req, res, "FAILED")
    );

    router.post("/payment/cancel", (req: any, res: any) =>
        updatePaymentStatus(req, res, "CANCELLED")
    );

    router.post("/payment/ipn", async (req: any, res: any) => {
        try {
            const { tran_id, val_id } = req.body;

            if (!tran_id || !val_id) {
                return res.status(400).json({ message: "Invalid payment information" });
            }

            await indexesReady;

            const result = await validatePayment(tran_id, val_id);

            if (!result) {
                return res.status(400).json({ message: "Payment verification failed" });
            }

            await saveSuccessfulPayment(result.pending, result.data, val_id);

            return res.json({
                success: true,
                message: "IPN received and payment verified",
            });

        } catch (error) {
            console.error(
                "IPN error:",
                error instanceof Error ? error.message : "Unknown error"
            );

            return res.status(500).json({ message: "IPN processing failed" });
        }
    });

    router.get("/donations", async (req: any, res: any) => {
        const allDonations = await donations.find({}).sort({ createdAt: -1 }).toArray();

        const result = await Promise.all(
            allDonations.map(async (donation: any) => {
                const payment = await payments.findOne({
                    donationId: donation._id,
                });

                return {
                    ...donation,
                    paymentStatus: payment?.status || "PENDING",
                    paymentMethod: payment?.paymentMethod || "N/A",
                    tranId: payment?.tranId || "",
                };
            })
        );

        res.json({ success: true, donations: result });
    });

    return router;
}