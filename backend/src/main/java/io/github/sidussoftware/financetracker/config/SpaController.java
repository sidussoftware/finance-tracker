package io.github.sidussoftware.financetracker.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
class SpaController {

  // App routes → the React app. No segment may contain a dot, so files (/assets/x.js) fall through
  // to the static resources and a missing one is a 404. /api and /actuator are never forwarded.
  // shortcut: routes up to 3 segments deep (/patrimonio/2026-11/x), add a pattern for deeper
  // routes.
  @GetMapping({
    "/{a:^(?!api|actuator)[^.]*}",
    "/{a:^(?!api|actuator)[^.]*}/{b:[^.]*}",
    "/{a:^(?!api|actuator)[^.]*}/{b:[^.]*}/{c:[^.]*}"
  })
  String index() {
    return "forward:/index.html";
  }
}
