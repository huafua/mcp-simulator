import EventEmitter from "events";
import { createInterface } from "readline";
import { fileURLToPath } from "url";

/**
 * @typedef {{[key:string]:any}} CalculationArgument 計算參數
 * @typedef {{success:boolean,reason?:string,result?:any}} CalculationResult 計算結果
 * @typedef {(args:CalculationArgument)=>CalculationResult} CalculationLogic 計算邏輯
 * @typedef {{pathname:string,args?:{[key:string]:any}}} CalculationCallArgument 調用參數
 */

export class StdioServer {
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
        this.eventEmitter = new EventEmitter();
    }

    /**
     * 獲取服務信息
     */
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
     * 注冊計算邏輯(直接通過Function注冊)
     * @param {CalculationLogic} callback 計算邏輯
     */
    registerTool(callback) {
        if (!callback || typeof callback != "function")
            throw new Error("Callback must be a function");
        let pathname = callback.name;
        if (pathname.trim() == "")
            throw new Error("Callback function must have a name");
        this.register(pathname, callback);
    }

    /**
     * 注冊多個邏輯
     * @param  {...CalculationLogic} callbacks 工具函數列表
     */
    registerTools(...callbacks) {
        callbacks.forEach(this.registerTool.bind(this));
    }

    /**
     * 尋取計算邏輯
     * @param {string} pathname 路由
     * @returns {CalculationLogic}
     */
    take(pathname) {
        if (!this.methods.has(pathname)) {
            const notFound = (args) => ({
                success: false,
                reason: `No CalculationLogic found for ${pathname}`,
            });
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
            let result = { success: false, message: "Malformed JSON" };
            try {
                let { pathname, args } = JSON.parse(text);
                let callback = this.take(pathname);
                result = await callback.call(this, args);
            } catch (e) {}
            this.eventEmitter.emit("data", result);
        });
        return this;
    }

    /**
     * 接收消息
     * @param {CalculationCallArgument} o 要傳輸的消息
     * @returns {CalculationResult}
     * **注意**：這裏需要用如下式調用，否則結果不正確，需要修復這bug
     * @example
     * await receive({pathname:string})
     */
    receive(o) {
        if (!o) throw new Error("O can't be empty");
        return new Promise((resolve) => {
            this.eventEmitter.once("data", (data) => resolve(data));
            this.server.emit("line", JSON.stringify(o) + "\n");
        });
    }

    /**
     * 獲取工具名稱列表
     * @returns {string}
     */
    getTools() {
        return [...this.methods.keys()].map((m) => `- ${m}`).join("\n");
    }
}

/*************************************************************/

/**
 * 生成數據
 * @typedef {{name:string;gender:string;age:number}} Student 學生類
 * @returns {{success:boolean;result:Student[]}}
 */
function generateData() {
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
}

export const server = new StdioServer();
server.register(
    "tools/list",
    (args) =>
        new Promise((resolve) =>
            setTimeout(() => resolve(generateData()), 3000),
        ),
);

const plus = ({ a, b }) => ({ success: true, result: a + b });
const minus = ({ a, b }) => ({ success: true, result: a - b });
const multiply = ({ a, b }) => ({ success: true, result: a * b });
const divide = ({ a, b }) => ({ success: true, result: a / b });
const play = ({ gameName }) => ({
    success: true,
    result: `Everyone likes ${gameName}`,
});

server.registerTools(plus, minus, multiply, divide, play);
server.start();

async function mainAsync() {
    let result = await server.receive({
        pathname: "plus",
        args: { a: 10, b: 2 },
    });
    console.log("10+2=", result);
    result = await server.receive({
        pathname: "minus",
        args: { a: 10, b: 2 },
    });
    console.log("10-2=", result);
    result = await server.receive({
        pathname: "multiply",
        args: { a: 10, b: 2 },
    });
    console.log("10*2", result);
    result = await server.receive({
        pathname: "divide",
        args: { a: 10, b: 2 },
    });
    console.log("10/2=", result);

    result = await server.receive({
        pathname: "play",
        args: {
            gameName: "Basketball",
        },
    });
    console.log(result, "xx");
}

mainAsync();
