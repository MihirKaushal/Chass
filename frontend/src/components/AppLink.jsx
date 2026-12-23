import { navigate, shouldHandleAppLink } from "../routing";

function AppLink({ href, children, onClick, ...props }) {
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (!shouldHandleAppLink(event)) return;
        event.preventDefault();
        navigate(href, { scrollToTop: true });
      }}
    >
      {children}
    </a>
  );
}

export default AppLink;
