import { createInterface } from "readline";
import { fileURLToPath } from "url";

/**
 * @typedef {{[key:string]:any}} CalculationArgument 計算參數
 * @typedef {{success:boolean,reason?:string,result:any}} CalculationResult 計算結果
 * @typedef {(args:CalculationArgument)=>CalculationResult} CalculationLogic 計算邏輯
 * @typedef {{pathname:string,args?:{[key:string]:any}}} CalculationCallArgument 調用參數
 */

class StdioServer {
    /**
     * 構造函數
     * @param {string} description 服務描述
     */
    constructor(description = "simple server") {
        this.description = description;
        this.server = createInterface({
            input: process.stdin,
            output: process.stdout,
        });
        /**
         * @type {Map<string,CalculationLogic>}
         */
        this.methods = new Map();
    }

    get information() {
        return {
            description: this.description,
            url: fileURLToPath(import.meta.url),
        };
    }

    /**
     * 注冊計算邏輯
     * @param {string} pathname 路由
     * @param {CalculationLogic} callback 計算邏輯
     */
    register(pathname, callback) {
        if (!pathname || typeof pathname != "string")
            throw new Error("Pathname must be a non-empty string");
        if (!callback && typeof callback != "function")
            throw new Error("Callback must be a function");
        this.methods.set(pathname, callback);
        return this;
    }

    /**
     * 尋取計算邏輯
     * @param {string} pathname 路由
     * @returns {CalculationLogic}
     */
    take(pathname) {
        if (!this.methods.has(pathname)) {
            const notFound = (args) => {
                this.send({
                    success: false,
                    reason: `No CalculationLogic found for ${pathname}`,
                });
            };
            return notFound;
        }

        return this.methods.get(pathname);
    }

    /**
     * 向外邊丟數據
     * @param {object} o 要發送的消息
     */
    send(o) {
        if (!o) throw new Error("O can't be empty");
        process.stdout.write(JSON.stringify(o) + "\n");
    }

    /**
     * 啓動服務
     * @returns {StdioServer}
     */
    start() {
        this.server.on("line", async (text) => {
            text = text.trim();
            try {
                let { pathname, args } = JSON.parse(text);
                let callback = this.take(pathname);
                let result = await callback.call(this, args);
                this.send(result);
            } catch (e) {
                this.send({ success: false, message: "malformed JSON" });
                this.server.close();
            }
        });
        return this;
    }

    /**
     * 接收消息
     * @param {CalculationCallArgument} o 要傳輸的消息
     */
    receive(o) {
        if (!o) throw new Error("O can't be empty");
        this.server.emit("line", JSON.stringify(o) + "\n");
        return this;
    }
}

export const server = new StdioServer()
    .register("tools/list", (args) => {
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                resolve({
                    success: true,
                    result: "Alice Bruce Chris Daniel Emma Frank Grace Henry Jake"
                        .split(/\s+/)
                        .map((name) => ({
                            name,
                            gender: Math.random() > 0.5 ? "female" : "male",
                            age: Math.ceil(Math.random() * 20) + 40,
                        })),
                });
            }, 3000);
        });
    })
    .register("plus", ({ a, b }) => ({ success: true, result: a + b }))
    .register("minus", ({ a, b }) => ({ success: true, result: a - b }))
    .start()
    .receive({ pathname: "minus", args: { a: 10, b: 2 } })
    .receive({ pathname: "tools/list" });
