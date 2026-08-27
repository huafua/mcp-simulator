import { WebServer } from "./webserver.js";

new WebServer(process.env.PORT)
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
    .start();
