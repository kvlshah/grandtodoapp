"use client";

import dynamic from "next/dynamic";

// The map, geolocation and local storage are browser-only, so skip prerendering.
const App = dynamic(() => import("./App"), {
  ssr: false,
  loading: () => (
    <div className="boot">
      <span className="boot-blip" />
    </div>
  ),
});

export default function ClientApp() {
  return <App />;
}
