import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import { ChakraProvider, extendTheme } from "@chakra-ui/react";
import { mode } from "@chakra-ui/theme-tools";
import { BrowserRouter } from "react-router-dom";

const styles = {
	global: (props) => ({
		body: {
			bg: mode("gray.100", "#000")(props),
			color: mode("gray.800", "whiteAlpha.900")(props),
		},
	}),
};

const config = {
	initialColorMode: "dark",
	useSystemColorMode: false,
};

const theme = extendTheme({ config, styles });

const setupTabIcon = () => {
	const c = document.createElement("canvas");
	c.width = c.height = 192;
	const ctx = c.getContext("2d");
	const g = ctx.createLinearGradient(0, 0, 192, 192);
	g.addColorStop(0, "#06B6D4");
	g.addColorStop(0.5, "#6366F1");
	g.addColorStop(1, "#EC4899");
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.roundRect(0, 0, 192, 192, 46);
	ctx.fill();
	ctx.strokeStyle = "#FFFFFF";
	ctx.lineWidth = 10;
	ctx.beginPath();
	ctx.arc(96, 96, 62, 0.3, Math.PI * 1.85);
	ctx.stroke();
	ctx.fillStyle = "#FFFFFF";
	ctx.font = "900 84px sans-serif";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText("M", 96, 102);

	let link = document.querySelector("link[rel*='icon']") || document.createElement("link");
	link.type = "image/png";
	link.rel = "icon";
	link.href = c.toDataURL("image/png");
	document.head.appendChild(link);
};

setupTabIcon();

ReactDOM.createRoot(document.getElementById("root")).render(
	<React.StrictMode>
		<BrowserRouter>
			<ChakraProvider theme={theme}>
				<App />
			</ChakraProvider>
		</BrowserRouter>
	</React.StrictMode>
);

if ("serviceWorker" in navigator) {
	window.addEventListener("load", () => {
		navigator.serviceWorker.register("/sw.js").catch(() => {});
	});
}
