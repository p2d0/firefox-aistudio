{ pkgs ? import <nixpkgs> {} }:

pkgs.mkShell {
  buildInputs = [
    pkgs.nodejs_22
  ];

  shellHook = ''
    echo "Claude Code Adapter for Google AI Studio - Nix Shell"
    echo "Node.js version: $(node -v)"
    echo "To start the server: cd server && node index.js"
  '';
}
