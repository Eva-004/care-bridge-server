
import { Router } from "express";
import { Db } from "mongodb";

const router = Router();

const statsRoutes = (db: Db) => {
  const helpRequestsCollection = db.collection("helpRequests");
  const paymentsCollection = db.collection("payments");

  router.get("/stats", async (req, res) => {
    try {
      const [
        totalRequests,
        approvedRequests,
        successfulDonations,
        peopleHelped,
      ] = await Promise.all([
        helpRequestsCollection.countDocuments(),

        helpRequestsCollection.countDocuments({
          status: "approved",
        }),

        paymentsCollection.countDocuments({
          status: "SUCCESS",
        }),

        helpRequestsCollection.aggregate([
          {
            $match: {
              status: "approved",
              userId: { $exists: true, $ne: "" },
            },
          },
          {
            $group: {
              _id: "$userId",
            },
          },
          {
            $count: "total",
          },
        ]).toArray(),
      ]);

      const verifiedSupport = totalRequests
        ? Math.round((approvedRequests / totalRequests) * 100)
        : 0;

      res.status(200).json({
        peopleHelped: peopleHelped[0]?.total || 0,
        helpRequests: totalRequests,
        successfulDonations,
        verifiedSupport,
      });
    } catch (error) {
      console.error("Stats API Error:", error);

      res.status(500).json({
        message: "Failed to fetch statistics",
      });
    }
  });

  return router;
};

export default statsRoutes;
