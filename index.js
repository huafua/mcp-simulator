import { spawn } from "child_process";
import { WebServer } from "./webserver.js";

new WebServer(process.env.PORT, { enableStatic: true })
    .get("/index", (req, res) => {
        res.json({
            state: "done",
            message: "Current user is " + req.query.get("username"),
        });
    })
    .post("/index", (req, res, server) => {
        res.json({
            message: "done post",
            body: req.body,
        });
    })
    .post("/stdio", (req, res, server) => {
        const p = spawn("node", ["stdioserver.js"]);
        p.stdout.addListener("data", (data) =>
            setTimeout(() => {
                res.end(data);
                p.stdout.removeAllListeners();
                p.kill();
            }),
        );
        return p.stdin.write(JSON.stringify(req.body) + "\n");
    })
    .start();
