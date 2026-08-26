const { McpServer } = require("./mcp.core");
/******************************************************************************/

const TEST_PORT = 3000;
new McpServer(process.env.PORT || 8889, { testMode: true, port: TEST_PORT })
    .register(
        {
            name: "info",
            description: "描述某個人信息",
        },
        () => ({
            result: "我的信息被公佈了",
        }),
    )
    .register(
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
    )
    .register(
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
    )
    .register(
        {
            name: "fetch-users",
            description: `fetch users from http://localhost:${TEST_PORT}`,
        },
        async () => {
            let response = await fetch(`http://localhost:${TEST_PORT}`);
            let data = await response.json();
            return data;
        },
    )
    .start();
