const http = require("http");

const PORT = 8888;

/**
 * @typedef {(args:{[key:str]:any})=>({result:any})} ToolCallable
 * @typedef {{name:string;description:string;args:{[key:string]:any}} | undefined} ToolDefinition
 * @typedef {Map<string,{handler:ToolCallable;definition:ToolDefinition}>} MethodContainer
 */

class MethodRegistry {
    constructor() {
        /**
         * @type {MethodContainer}
         */
        this.methods = new Map();
        this.init();
    }

    /**
     * 注冊工具
     * @param {string} toolName 工具名稱
     * @param {ToolDefinition} toolDefinition 工具定義
     * @param {ToolCallable} callback 工具實現方法
     */
    register(toolName, toolDefinition, callback) {
        if (!toolName || typeof toolName != "string") {
            throw new Error("ToolName must be a non-empty string");
        }

        if (!toolDefinition || typeof toolDefinition != "object") {
            throw new Error("ToolDefinition must be a non-null object");
        }

        if (!callback || typeof callback != "function") {
            throw new Error(
                "Callback must be a function receives object as argument",
            );
        }
        if ([...this.methods.keys()].includes(toolName)) {
            throw new Error(
                `Tool '${toolName}' already registered, you may change to another name`,
            );
        }

        this.methods.set(toolName, {
            definition: toolDefinition,
            handler: callback,
        });
    }

    init() {
        this.register(
            "tool/list",
            {
                name: "tool/list",
                description: "list all the tools",
            },
            ({}) => {
                return [...this.methods.values()]
                    .map((x) => x.definition)
                    .filter((d) => d.name != "tool/list");
            },
        );
        this.register(
            "hello",
            {
                name: "hello",
                description: "just say hello to someone",
                args: {
                    username: "string",
                },
            },
            ({ username }) => {
                return {
                    result: `My name is ${username}`,
                };
            },
        );

        this.register(
            "calculate",
            {
                name: "calculate",
                description: "calculate sum of two numbers",
                args: {
                    a: "number",
                    b: "number",
                },
            },
            ({ a, b }) => {
                return {
                    result: a + b,
                };
            },
        );

        this.register(
            "concat",
            {
                name: "concat",
                description: "concatnate two strings",
                args: {
                    a: "string",
                    b: "string",
                },
            },
            (a, b) => {
                return {
                    result: `${a + b}`,
                };
            },
        );
    }

    /**
     * 執行request中的方法
     * @param {http.IncomingMessage & {params:ToolDefinition}} request 請求對象
     * @returns {{reuslt:any}} 計算結果
     */
    execute(request) {
        let { name, args } = request.params;
        let handler = this.methods.get(name);
        if (!handler) return null;
        return handler.handler.call(this, args);
    }
}

class MethodServer {
    /**
     * 構造方法
     * @param {number} port 監聽的端口
     */
    constructor(port) {
        this.port = port;

        this.server = http.createServer(this.handleRequest.bind(this));
        this.registry = new MethodRegistry();
    }
    /**
     * 注冊工具
     * @param {string} toolName 工具名稱
     * @param {ToolDefinition} toolDefinition 工具定義
     * @param {ToolCallable} callback 工具實現方法
     * @returns {MethodServer}
     */
    register = (toolName, toolDefinition, callback) => {
        this.registry.register(toolName, toolDefinition, callback);
        return this;
    };

    handleRequest(req, res) {
        let contentType = req.headers["content-type"];
        if (!contentType || !contentType.includes("application/json")) {
            res.setHeader("content-type", "application/json");
            return res.end(
                JSON.stringify({
                    code: 406,
                    message: "Content-type must be 'application/json'",
                }),
            );
        }

        let chunks = Buffer.alloc(0);
        req.on("data", (chunk) => {
            chunks = Buffer.concat([chunks, chunk]);
        });

        req.on("end", () => {
            let params = {};
            try {
                params = JSON.parse(chunks.toString());
            } catch (e) {
                res.setHeader("Content-type", "application/json");
                return res.end(
                    JSON.stringify({
                        code: 500,
                        message: "Request body is not valid format",
                    }),
                );
            }

            let { name, args } = params;
            if (!name) {
                res.setHeader("Content-type", "application/json");
                return res.end(
                    JSON.stringify({
                        code: 406,
                        message: "Name must be provided",
                    }),
                );
            }

            req.params = params;

            let result = this.registry.execute(req);
            res.setHeader("Content-type", "application/json");
            res.writeHead(200, "Success");
            res.end(JSON.stringify(result));
        });
    }

    start() {
        this.server.listen(this.port, () => {
            console.log(`Server running at ${this.port}`);
        });
    }
}

new MethodServer(8888)
    .register(
        "info",
        {
            name: "info",
            description: "描述某個人信息",
        },
        () => ({
            result: "我的信息被公佈了",
        }),
    )
    .start();
