const { McpServer } = require("./mcp.core");
/******************************************************************************/

new McpServer(process.env.PORT || 8889)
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
            name: "fetch-posts",
            description:
                "fetch posts from https://jsonplaceholder.typicode.com/posts",
        },
        async () => {
            return [
                {
                    id: 1,
                    name: "Leanne Graham",
                    username: "Bret",
                    email: "Sincere@april.biz",
                    address: {
                        street: "Kulas Light",
                        suite: "Apt. 556",
                        city: "Gwenborough",
                        zipcode: "92998-3874",
                        geo: {
                            lat: "-37.3159",
                            lng: "81.1496",
                        },
                    },
                    phone: "1-770-736-8031 x56442",
                    website: "hildegard.org",
                    company: {
                        name: "Romaguera-Crona",
                        catchPhrase: "Multi-layered client-server neural-net",
                        bs: "harness real-time e-markets",
                    },
                },
            ];
        },
    )
    .start();
