import mongoose from "mongoose";
import { DATABASE_URL } from "../src/config.js";

export const connectDb = async () => {
  if (!DATABASE_URL) throw new Error("Set DATABASE_URL in .env first");
  await mongoose.connect(DATABASE_URL, { serverSelectionTimeoutMS: 20_000 });
  console.log(`Connected to database "${mongoose.connection.db?.databaseName}"`);
  return mongoose.connection;
};

export const run = (main: () => Promise<void>) =>
  main()
    .then(() => mongoose.disconnect())
    .catch(async (error) => {
      console.error(`\n🔥 ${(error as Error).message}`);
      await mongoose.disconnect();
      process.exit(1);
    });
