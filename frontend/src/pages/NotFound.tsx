import { Link } from "react-router-dom";
import { Empty } from "../components/ui";
export default function NotFound() {
  return <Empty>Page not found. <Link to="/" className="text-cyan-300 underline">Go home</Link></Empty>;
}
