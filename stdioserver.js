import readline from "readline";
import { createRequire } from "module";
import fs from "fs";

class StdioServer {
    constructor() {
        /**
         * @type {Map<string,(args:{[key:string]:any})=>result?:any>}}
         */
        this.registerdMethods = new Map();

        this.rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
        });
    }

    register(toolName, handler) {
        if (!toolName || typeof toolName !== "string") {
            throw new Error("ToolName must be a non-empty string");
        }
        if (!handler || typeof handler !== "function") {
            throw new Error(
                "Handler must be a function receives a plain object",
            );
        }

        this.registerdMethods.set(toolName, handler);
    }

    withDefault() {
        this.register("add", ({ a, b }) => a + b);
        this.register("subtract", ({ a, b }) => a - b);
        this.register(
            "multiply",
            ({ a, b }) =>
                new Promise((resolve, reject) =>
                    setTimeout(() => resolve(a * 10 * b), 1000),
                ),
        );
        this.register("divide", ({ a, b }) => a / b);
        this.register("hi", ({ username }) => "say hi to " + username);
        return this;
    }

    send(o) {
        return process.stdout.write(JSON.stringify(o) + "\n");
    }

    start() {
        this.rl.on("line", async (line) => {
            line = line.trim();
            let params = {};
            try {
                params = JSON.parse(line);
            } catch (e) {
                return this.send({
                    success: false,
                    reason: "User input is not standard JSON string",
                });
            }

            const { method, args } = params;
            if (!method || typeof method != "string") {
                return this.send({
                    success: false,
                    reason: "Method must be provide",
                });
            }

            if (typeof args != "object") {
                return this.send({
                    success: false,
                    reason: "Args must be a plain object",
                });
            }

            let handler =
                this.registerdMethods.get(method) ||
                (() => ({
                    success: false,
                    reason: `Can't find method for ${method}`,
                }));

            let result = await handler.call(null, args);
            if (!Object.hasOwn(result, "reason")) {
                result = Object.assign(result, { success: true });
            }
            this.send(result);
        });
    }

    listTools() {
        this.register("tools/list", () => {
            return {
                result: [...this.registerdMethods.keys()].filter(
                    (n) => n !== "tools/list",
                ),
            };
        });
    }

    loadTools() {
        if (!fs.existsSync("./tools.js")) return this;
        const require = createRequire(import.meta.url);
        /**
         * @type {{[toolName:string]:(args:{[key:string]:any})=>any}}
         */
        let tools = require("./tools");
        for (let toolName in tools) {
            this.register(toolName, tools[toolName].bind(this));
        }
        this.listTools();
        return this;
    }

    stop() {
        this.rl.close();
    }
}

new StdioServer().loadTools().start();
