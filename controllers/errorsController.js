exports.pageNotFoundError = (req, res) => {
  res.status(404).render("errors/404", { pageTitle: "Page not found", activePage: "" });
};

exports.internalServerError = (error, req, res, next) => {
  console.error(`Application error: ${error.stack || error.message}`);
  if (res.headersSent) return next(error);
  res.status(500).render("errors/500", { pageTitle: "Something went wrong", activePage: "" });
};
