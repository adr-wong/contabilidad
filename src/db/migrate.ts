import { openDatabase } from "./database";

const { sqlite } = openDatabase();
sqlite.close();
