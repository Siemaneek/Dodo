/* Always serve the site over HTTPS */
if (location.protocol === 'http:' && !/^(localhost|127\.|\[::1\])/.test(location.hostname)) {
	location.replace('https://' + location.host + location.pathname + location.search + location.hash);
}
document.documentElement.classList.add('js');
