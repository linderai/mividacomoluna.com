if (parent !== window) {
  new ResizeObserver(([entry]) => {
    const height = Math.ceil(entry.target.getBoundingClientRect().height);
    if (height > 0) parent.postMessage({ type: "mvcl-demo-size", height }, location.origin);
  }).observe(document.querySelector(".shell"));
}
