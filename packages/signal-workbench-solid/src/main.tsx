import { render } from "@solidjs/web";
import { App } from "./app.jsx";
import "./styles.css";

const root = document.getElementById("app");
if (root === null) throw new Error("index.html has no #app");
render(() => <App />, root);
