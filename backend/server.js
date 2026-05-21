import dotenv from "dotenv";
import app from "./app.js";
import { sequelize } from "./models/index.js";

dotenv.config();

const PORT = Number(process.env.PORT || 3000);

const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log("[boot] database connected");

    if (process.env.DB_SYNC === "true") {
      await sequelize.sync({ alter: false });
      console.log("[boot] database sync complete");
    }

    const server = app.listen(PORT, () => {
      console.log(`[boot] server running on port ${PORT}`);
    });

    process.on("SIGINT", async () => {
      console.log("[boot] shutdown signal received");
      await sequelize.close();

      server.close(() => {
        console.log("[boot] server stopped");
        process.exit(0);
      });
    });
  } catch (error) {
    console.error("[boot] failed to start server", error);
    process.exit(1);
  }
};

startServer();
