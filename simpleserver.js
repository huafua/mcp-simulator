import { createInterface } from "readline";

/**
 * @typedef {{[key:string]:any}} CalculationArgument 計算參數
 * @typedef {{success:boolean,reason?:string,result:any}} CalculationResult 計算結果
 * @typedef {(args:CalculationArgument)=>CalculationResult} CalculationLogic 計算邏輯
 * @typedef {{pathname:string,args?:{[key:string]:any}}} CalculationCallArgument 調用參數
 */

class StdioServer {
    constructor() {
        this.server = createInterface({
            input: process.stdin,
            output: process.stdout,
        });
        /**
         * @type {Map<string,CalculationLogic>}
         */
        this.methods = new Map();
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

    send(o) {
        if (!o) throw new Error("O can't be empty");
        process.stdout.write(JSON.stringify(o) + "\n");
    }

    start() {
        this.server.on("line", (text) => {
            text = text.trim();
            try {
                let { pathname, args } = JSON.parse(text);
                let callback = this.take(pathname);
                let result = callback.call(this, args);
                this.send(result);
            } catch (e) {
                this.send({
                    success: false,
                    message: "malformed JSON",
                });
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

new StdioServer()
    .register("tools/list", (args) => {
        return {
            success: true,
            result: "Alice Bruce Chris Daniel Emma Frank Grace Henry Jake"
                .split(/\s+/)
                .map((name) => ({
                    name,
                    gender: Math.random() > 0.5 ? "female" : "male",
                    age: Math.ceil(Math.random() * 20) + 40,
                })),
        };
    })
    .register("plus", ({ a, b }) => {
        return {
            success: true,
            result: a + b,
        };
    })
    .register("minus", ({ a, b }) => {
        return {
            success: true,
            result: a - b,
        };
    })
    .start()
    .receive({
        pathname: "minus",
        args: {
            a: 10,
            b: 2,
        },
    })
    .receive({
        pathname: "tools/list",
    });
