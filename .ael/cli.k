import ael
import ael.impl
import ael.ref

ael.Component("cli") {
    title = "Command-line entry point"
    runtime = "bun_executable"
    statement = "Composes the init, lint, and build commands into the klevar executable and reports unexpected errors."
    implements = [ref.interface("command_line")]
    uses = [
        ael.Use(ref.component("build")) {
            purpose = "Registers the build command as a subcommand."
            parts = [ref.component("build").operation("run_build")]
        }
        ael.Use(ref.component("init")) {
            purpose = "Registers the init command as a subcommand."
            parts = [ref.component("init").operation("run_init")]
        }
        ael.Use(ref.component("lint")) {
            purpose = "Registers the lint command as a subcommand."
            parts = [ref.component("lint").operation("run_lint")]
        }
        ael.Use(ref.component("gunshi")) { purpose = "Parses arguments, dispatches subcommands, and renders usage and suggestions." }
    ]
}

ael.Operation(ref.component("cli"), "run_cli") {
    title = "Dispatch a subcommand"
    statement = "Parses the arguments, runs the chosen subcommand, and turns an unexpected error into one line and exit code 1."
    interface = ref.interface("command_line")
    calls = [
        ref.component("init").operation("run_init")
        ref.component("lint").operation("run_lint")
        ref.component("build").operation("run_build")
    ]
    effects = { has = ["io"] }
    post = ["Invalid arguments end with exit code 2."]
    errors = {
        unexpected = "Prints `error: <message>` and a hint to rerun with --debug, then exits 1. With --debug the error is rethrown with its traceback."
    }
}

impl.Bind(ref.component("cli")) { owns = [impl.glob("apps/cli/**")] }

impl.Bind(ref.component("cli").operation("run_cli")) {
    code = [
        impl.symbol("root", "apps/cli/src/main.ts", purpose = "Root command under which the three subcommands are registered.")
        impl.symbol("debug", "apps/cli/src/main.ts", purpose = "Plugin that adds --debug and catches unexpected errors.")
    ]
    unverified = [impl.Gap { reason = "No test runs the executable, so a changed exit code for invalid arguments or unexpected errors would pass the suite." }]
}
