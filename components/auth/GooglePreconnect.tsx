"use client";

import ReactDOM from "react-dom";

/**
 * Warms the connection to Google before the sign-in script is asked for.
 *
 * Both pages under the (auth) layout render the Google button, and the script
 * it needs is fetched only once React has mounted the component — so without
 * this the DNS lookup and TLS handshake start *after* hydration, which is most
 * of why the button used to arrive a second or two behind the form.
 *
 * A raw <link rel="preconnect"> does not work here: Next drops it, and the
 * framework's documented route for resource hints is ReactDOM.preconnect.
 *
 * Measured, the hints are inserted by React on the client rather than appearing
 * in the server HTML — so this buys the handshake the gap between hydration and
 * the script request, not the whole page load. Smaller than a hint in the
 * initial HTML would be, but it is what the framework offers and it is ahead of
 * where the fetch would otherwise start.
 *
 * ssl.gstatic.com is included because that is where the button's assets come
 * from once the library loads.
 */
export function GooglePreconnect() {
  ReactDOM.preconnect("https://accounts.google.com", { crossOrigin: "anonymous" });
  ReactDOM.preconnect("https://ssl.gstatic.com", { crossOrigin: "anonymous" });

  return null;
}
