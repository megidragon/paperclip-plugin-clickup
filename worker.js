import plugin from "./dist/worker.js";
import { startWorkerRpcHost } from "@paperclipai/plugin-sdk";
startWorkerRpcHost({ plugin });
