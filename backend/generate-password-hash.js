
const bcrypt = require("bcryptjs");

if (!process.stdin.isTTY) {
  console.error("Please run this script directly in your terminal.");
  process.exit(1);
}

let password = "";
let finished = false;

process.stdout.write("Enter your owner password (input hidden): ");

process.stdin.setRawMode(true);
process.stdin.resume();

process.stdin.on("data", async (data) => {
  if (finished) return;

  for (const char of data.toString()) {
    if (char === "\u0003") {
      process.stdout.write("\nCancelled.\n");
      process.exit(0);
    }

    if (char === "\r" || char === "\n") {
      finished = true;
      process.stdin.setRawMode(false);
      process.stdin.pause();

      if (!password) {
        console.log("\nPassword cannot be empty.");
        process.exit(1);
      }

      const hash = await bcrypt.hash(password, 12);

      console.log("\n\nYour password hash:\n");
      console.log(hash);
      console.log("\nCopy this hash into Render's OWNER_PASSWORD_HASH variable.");

      password = "";
      return;
    }

    if (char === "\u007f" || char === "\b") {
      password = password.slice(0, -1);
    } else if (char >= " ") {
      password += char;
    }
  }
});
