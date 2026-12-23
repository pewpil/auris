import type { JSX } from "@solidjs/web";
import { Router } from "./router";
import "./app.css";

export default function App(): JSX.Element {
  return <Router>{(props) => props.children}</Router>;
}
