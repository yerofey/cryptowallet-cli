# Just the Docs 0.12.0 assumes focus always moves to another element.
# A click outside search or navigation can supply a null relatedTarget.
Jekyll::Hooks.register :pages, :post_render do |page|
  next unless page.url == "/assets/js/just-the-docs.js"

  statement = "const nextFocusedElement = evt.relatedTarget;"
  page.output = page.output.sub(statement, "#{statement}\n    if (!nextFocusedElement) return hideSearch();")
end
