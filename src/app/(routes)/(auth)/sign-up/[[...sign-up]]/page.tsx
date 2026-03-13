import { SignUp } from "@clerk/nextjs";
import { MeshGradient } from "@paper-design/shaders-react";

export default function Page() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0">
        <MeshGradient
          style={{ height: "100%", width: "100%" }}
          distortion={0.25}
          swirl={0.8}
          grainMixer={0}
          grainOverlay={0}
          speed={1}
          offsetX={0}
          colors={[
            "hsl(36, 33%, 97%)",
            "hsl(44, 85%, 89%)",
            "hsl(44, 29%, 90%)",
          ]}
        />
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center px-8">
        <SignUp />
      </div>
    </main>
  );
}
