import { spawn } from "child_process";
import { WebServer } from "./webserver.js";

new WebServer(process.env.PORT, { enableStatic: true })
    .get("/index", (req, res) => {
        res.json({
            state: "done",
            message: "Current user is " + req.query.get("username"),
        });
    })
    .post("/index", (req, res) => {
        res.json({
            message: "done post",
            body: req.body,
        });
    })
    .post("/stdio", (req, res) => {
        const p = spawn("node", ["stdioserver.js"]);
        p.stdout.addListener("data", (data) =>
            setTimeout(() => {
                res.end(data);
                p.stdout.removeAllListeners();
            }),
        );
        return p.stdin.write(JSON.stringify(req.body) + "\n");
    })
    .start();
