import http from "http";
import fs from "fs";
import crypto from "crypto";
import path from "path";
import { createRequire } from "module";
import { spawn } from "child_process";

/**
 * @typedef {http.IncomingMessage & {query:Map<string,any>,body:{[key:string]:any}}} MyRequest 請求
 * @typedef {http.ServerResponse & {json:function(string|Record<string,any>)} } MyResponse 響應
 * @typedef {"GET"|"POST"|"PUT"|"DELETE"} SupportedMethod 支持的方式
 * @typedef {(req:MyRequest,res:MyResponse,server?:WebServer)=>void} RouteCallback 路由回調
 * @typedef {Map<string,RouteCallback>} RouteMap 路由容器
 */

export class WebServer {
    /**
     * 構造函數
     * @param {number} port 監聽端口
     * @param {object} config 配置項
     * @param {string} config.staticRoot
     * @param {boolean} config.enableStatic
     */
    constructor(port, config) {
        this.port = port;
        /**
         * @type {Record<SupportedMethod,RouteMap>}
         */
        this.routes = {
            GET: new Map(),
            POST: new Map(),
        };
        this.config = Object.assign(
            { enableStatic: true, staticRoot: "www" },
            config,
        );
        this.server = http.createServer(this.handleRequest.bind(this));

        /**
         * @type {Map<string,{description:string,process:import("child_process").ChildProcessWithoutNullStreams>}}
         */
        this.mcps = new Map();
    }

    /**
     * 从mcps.js加載mcp
     * @returns {WebServer}
     */
    loadMcps() {
        if (!fs.existsSync("./mcps.js")) return;
        const require = createRequire(import.meta.url);
        /**
         * @type {string[]}
         */
        const { mcps } = require("./mcps.js");
        mcps.forEach((mcp) => {
            let mcpProcess = spawn("node", [mcp.path]);
            this.mcps.set(this.generateId(mcp.path), {
                description: mcp.description,
                process: mcpProcess,
            });
        });
    }
    /**
     * 根據mcp文件路徑經md5生成一個id
     * @param {string} mcpFileName mcp文件路徑
     * @returns {string}
     */
    generateId(mcpFileName) {
        return crypto.createHash("md5").update(mcpFileName).digest("hex");
    }

    /**
     * 創建路由注冊器
     * @param {SupportedMethod} method 注冊路由方式
     * @returns {(pathnaem:string,callback:RouteCallback)=>WebServer}
     */
    createRouteRegister(method) {
        return (pathname, callback) => {
            if (!pathname || typeof pathname !== "string") {
                throw new Error("Pathname must be a non-empty string");
            }
            if (!callback || typeof callback !== "function") {
                throw new Error(
                    "Callback must be a function receives request and response",
                );
            }

            if (this.routes[method].has(pathname)) {
                throw new Error(`Pathname '${pathname}' already registered`);
            }

            this.routes[method].set(pathname, callback);
            return this;
        };
    }

    /**
     * 註冊一個處理 GET 請求的路由註冊器     *
     */
    get = this.createRouteRegister("GET");

    /**
     * 註冊一個處理 POST 請求的路由註冊器     *
     */
    post = this.createRouteRegister("POST");

    /**
     * 註冊一個處理 PUT 請求的路由註冊器     *
     */
    put = this.createRouteRegister("PUT");

    /**
     * 註冊一個處理 DELETE 請求的路由註冊器     *
     */
    delete = this.createRouteRegister("DELETE");

    /**
     * 找不到资源
     * @param {MyRequest} req 請求對象
     * @param {MyResponse} res 響應對象
     */
    notFound(req, res) {
        res.json({
            code: 404,
            message: `can't find resource '${req.url}'`,
        });
    }

    /**
     * 嘗試靜態資源
     * @param {MyRequest} req 請求對象
     * @returns {Promise<{success:boolean,reason?:string,content?:string|Buffer}>}
     */
    tryUseStatic(req) {
        return new Promise((resolve, reject) => {
            if (!this.config.enableStatic)
                return reject({
                    success: false,
                    reason: "Static Service is not activated",
                });
            let urlObject = new URL(req.url, `http://${req.headers.host}`);
            let filepath = urlObject.pathname.slice(1);
            if (filepath == "")
                return reject({ success: false, reason: "Not a file" });
            filepath = path.join(this.config.staticRoot, filepath);
            fs.stat(filepath, (e, stat) => {
                if (e) {
                    return reject({
                        success: false,
                        reason: e.message,
                    });
                }

                if (!stat.isFile())
                    return reject({
                        success: false,
                        reason: `${filepath} is not a file`,
                    });
                fs.readFile(filepath, (err, content) => {
                    if (err)
                        return reject({
                            success: false,
                            reason: err,
                        });
                    resolve({
                        success: true,
                        content,
                    });
                });
            });
        });
    }

    /**
     * 提取
     * @param {MyRequest} req 請求對象
     */
    extract(req) {
        req.body = {};
        let chunks = Buffer.alloc(0);
        let contentType = req.headers["content-type"];
        req.on("data", (chunk) => {
            chunks = Buffer.concat([chunks, chunk]);
        });
        req.on("end", () => {
            if (!contentType) return;
            if (contentType.includes("application/json")) {
                try {
                    req.body = Object.assign(
                        req.body,
                        JSON.parse(chunks.toString()),
                    );
                } catch (e) {}
            }
            if (contentType.includes("application/x-www-form-urlencoded")) {
                req.body = Object.assign(
                    req.body,
                    Object.fromEntries(
                        chunks
                            .toString()
                            .split("&")
                            .map((kv) => kv.split("=")),
                    ),
                );
            }
        });
    }

    /**
     * 处理请求
     * @param {http.IncomingMessage} req 請求對象
     * @param {http.ServerResponse} res 響應對象
     */
    async handleRequest(req, res) {
        let urlObject = new URL(req.url, `http://${req.headers.host}`);
        /**
         * @type {SupportedMethod}
         */
        let method = req.method.toLocaleUpperCase();
        let pathname = urlObject.pathname;
        try {
            let r = await this.tryUseStatic(req);
            if (r.success) return res.end(r.content);
        } catch (e) {
            req.query = urlObject.searchParams;
            res.json = (data) => {
                res.setHeader("Content-type", "application/json");
                if (!data) return res.end();
                if (typeof data == "string") return res.end(data);
                return res.end(JSON.stringify(data));
            };

            if (method === "POST") this.extract(req);
            let callback = this.routes[method].get(pathname) || this.notFound;
            setTimeout(callback.bind(this, req, res, this));
        }
    }

    start() {
        this.server.listen(this.port, () => {
            console.log(`Server running at ${this.port}`);
        });
    }

    /**
     *
     * @param {string} mcp mcp文件路徑
     * @returns {RouteCallback}
     */
    applyStdio() {
        this.loadMcps();
        this.post("/stdio/call", async (req, res, server) => {
            let mcpId = req.body.mcpId;
            // let p = this.mcps.get(mcpId);
            // if (!p) {
            //     return res.json({
            //         success: false,
            //         reason: `No MCP with id '${mcpId}' found`,
            //     });
            // }
            // p.process.stdout.addListener("data", (data) =>
            //     setTimeout(() => {
            //         res.end(data);
            //         p.process.stdout.removeAllListeners();
            //     }),
            // );
            // return p.process.stdin.write(JSON.stringify(req.body) + "\n");
            let data = await this.requestMcpServer(mcpId, req.body);
            res.json({ mcpResponse: data });
        });
        this.post("/stdio/list", async (req, res) => {
            // Promise.all(
            //     [...this.mcps.keys()].map((mcpId) => {
            //         return new Promise((resolve, reject) => {
            //             let mcpInstance = this.mcps.get(mcpId);
            //             let p = mcpInstance.process;
            //             p.stdout.addListener("data", (detail) => {
            //                 resolve({
            //                     mcpId,
            //                     description: mcpInstance.description,
            //                     methods: JSON.parse(detail.toString()).result,
            //                 });
            //             });
            //             p.stdin.write(
            //                 JSON.stringify({
            //                     method: "tools/list",
            //                     args: {},
            //                 }) + "\n",
            //             );
            //         });
            //     }),
            // ).then((result) => res.json(result));
            let result = await this.listAvailableMcpServers();
            res.json({ success: true, result });
        });
        return this;
    }

    listAvailableMcpServers() {
        return Promise.all(
            [...this.mcps.keys()].map((mcpId) => {
                return new Promise((resolve, reject) => {
                    let mcpInstance = this.mcps.get(mcpId);
                    let p = mcpInstance.process;
                    p.stdout.addListener("data", (detail) => {
                        resolve({
                            mcpId,
                            description: mcpInstance.description,
                            methods: JSON.parse(detail.toString()).result,
                        });
                    });
                    p.stdin.write(
                        JSON.stringify({
                            method: "tools/list",
                            args: {},
                        }) + "\n",
                    );
                });
            }),
        );
    }

    requestMcpServer(mcpId, body) {
        return new Promise((resolve, reject) => {
            let p = this.mcps.get(mcpId);
            if (!p) {
                reject({
                    success: false,
                    reason: `No MCP with id '${mcpId}' found`,
                });
            }
            p.process.stdout.addListener("data", (data) =>
                setTimeout(() => {
                    resolve(JSON.parse(data));
                    p.process.stdout.removeAllListeners();
                }),
            );
            return p.process.stdin.write(JSON.stringify(body) + "\n");
        });
    }
}
