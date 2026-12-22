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

// Auto-generate MSphere (M) PNG Icons for Browser Tab & PWA Install
const setupMSphereIcons = () => {
	const makeIcon = (size) => {
		const c = document.createElement("canvas");
		c.width = c.height = size;
		const ctx = c.getContext("2d");
		const g = ctx.createLinearGradient(0, 0, size, size);
		g.addColorStop(0, "#06B6D4");
		g.addColorStop(0.5, "#6366F1");
		g.addColorStop(1, "#EC4899");
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.roundRect(0, 0, size, size, size * 0.24);
		ctx.fill();
		ctx.strokeStyle = "#FFFFFF";
		ctx.lineWidth = size * 0.05;
		ctx.beginPath();
		ctx.arc(size / 2, size / 2, size * 0.32, 0.3, Math.PI * 1.85);
		ctx.stroke();
		ctx.fillStyle = "#FFFFFF";
		ctx.font = `900 ${size * 0.44}px sans-serif`;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText("M", size / 2, size / 2 + size * 0.03);
		return c.toDataURL("image/png");
	};

	const icon192 = makeIcon(192);
	const icon512 = makeIcon(512);

	let link = document.querySelector("link[rel*='icon']") || document.createElement("link");
	link.type = "image/png";
	link.rel = "icon";
	link.href = icon192;
	document.head.appendChild(link);

	const manifest = {
		name: "MSphere",
		short_name: "MSphere",
		start_url: window.location.origin + "/",
		scope: window.location.origin + "/",
		display: "standalone",
		background_color: "#000000",
		theme_color: "#000000",
		icons: [
			{ src: icon192, sizes: "192x192", type: "image/png", purpose: "any maskable" },
			{ src: icon512, sizes: "512x512", type: "image/png", purpose: "any maskable" },
		],
	};
	const blob = new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" });
	let mLink = document.querySelector("link[rel='manifest']") || document.createElement("link");
	mLink.rel = "manifest";
	mLink.href = URL.createObjectURL(blob);
	document.head.appendChild(mLink);
};

setupMSphereIcons();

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
