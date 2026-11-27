param(
    [Parameter(Mandatory = $true)]
    [string]$OutputPath,

    [string]$ProjectName = "TiaOpennessController",

    [ValidateSet("Auto", "V15", "V15_1", "V16", "V17", "V18", "V19", "V20", "V21")]
    [string]$TiaVersion = "Auto",

    [switch]$Force
)

$ErrorActionPreference = "Stop"

function Get-TiaPublicApiInstallations {
    $automationRoot = "C:\Program Files\Siemens\Automation"
    if (-not (Test-Path -LiteralPath $automationRoot)) {
        return @()
    }

    $supportedVersions = @("V15", "V15_1", "V15.1", "V16", "V17", "V18", "V19", "V20", "V21")
    $installations = @()

    $portalRoots = Get-ChildItem -LiteralPath $automationRoot -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -like "Portal V*" }

    foreach ($portalRoot in $portalRoots) {
        $publicApiRoot = Join-Path $portalRoot.FullName "PublicAPI"
        if (-not (Test-Path -LiteralPath $publicApiRoot)) {
            continue
        }

        foreach ($apiDir in (Get-ChildItem -LiteralPath $publicApiRoot -Directory -ErrorAction SilentlyContinue)) {
            $rawVersion = $apiDir.Name
            if ($supportedVersions -notcontains $rawVersion) {
                continue
            }

            $publicApi = $apiDir.FullName
            $engineeringDll = Join-Path $publicApi "Siemens.Engineering.dll"
            if (Test-Path -LiteralPath $engineeringDll) {
                $normalized = $rawVersion.TrimStart("V").Replace("_", ".")
                $parts = $normalized.Split(".")
                $major = [int]$parts[0]
                $minor = if ($parts.Length -gt 1) { [int]$parts[1] } else { 0 }
                $installations += [pscustomobject]@{
                    Version = ("V" + $normalized).Replace(".", "_")
                    PortalRoot = $portalRoot.FullName
                    PublicApi = $publicApi
                    Major = $major
                    Minor = $minor
                }
            }
        }
    }

    return $installations | Sort-Object -Property Major, Minor -Descending -Unique
}

function Resolve-TiaPublicApi {
    param([string]$RequestedVersion)

    $installations = @(Get-TiaPublicApiInstallations)
    if ($RequestedVersion -eq "Auto") {
        if ($installations.Count -eq 0) {
            throw "No TIA Portal PublicAPI installation was found for V15 through V21."
        }

        return $installations[0]
    }

    $match = $installations | Where-Object { $_.Version -eq $RequestedVersion } | Select-Object -First 1
    if ($null -ne $match) {
        return $match
    }

    $fallbackRoot = Join-Path "C:\Program Files\Siemens\Automation" "Portal $RequestedVersion"
    return [pscustomobject]@{
        Version = $RequestedVersion
        PortalRoot = $fallbackRoot
        PublicApi = (Join-Path $fallbackRoot "PublicAPI\$RequestedVersion")
        Major = [int]$RequestedVersion.TrimStart("V").Split("_")[0]
        Minor = 0
    }
}

function Test-CurrentUserInTiaOpennessGroup {
    $groupName = "Siemens TIA Openness"
    $currentUser = "$env:USERDOMAIN\$env:USERNAME"
    $shortUser = "$env:USERNAME"

    try {
        $members = @(net localgroup $groupName 2>$null)
        if ($LASTEXITCODE -ne 0 -or $members.Count -eq 0) {
            Write-Warning "Could not inspect local group '$groupName'. If this is the first Openness run, add the user with: net localgroup `"$groupName`" `"$shortUser`" /add"
            return
        }

        $isMember = $false
        foreach ($member in $members) {
            $trimmed = $member.Trim()
            if ($trimmed -ieq $currentUser -or $trimmed -ieq $shortUser) {
                $isMember = $true
                break
            }
        }

        if (-not $isMember) {
            Write-Warning "Current user '$currentUser' was not found in '$groupName'. Run PowerShell as Administrator: net localgroup `"$groupName`" `"$shortUser`" /add"
            Write-Warning "After adding the user, sign out and sign in again before running Openness automation."
        }
    }
    catch {
        Write-Warning "Could not verify '$groupName' membership: $($_.Exception.Message)"
    }
}

$target = Join-Path -Path (Resolve-Path -Path $OutputPath).Path -ChildPath $ProjectName
if ((Test-Path -LiteralPath $target) -and -not $Force) {
    throw "Target already exists: $target. Re-run with -Force to overwrite scaffold files."
}

New-Item -ItemType Directory -Path $target -Force | Out-Null

$tiaInstall = Resolve-TiaPublicApi -RequestedVersion $TiaVersion
$resolvedTiaVersion = $tiaInstall.Version
$publicApi = $tiaInstall.PublicApi
Test-CurrentUserInTiaOpennessGroup

$csprojTemplate = @'
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net48</TargetFramework>
    <LangVersion>latest</LangVersion>
    <TiaPublicApi>__PUBLIC_API__</TiaPublicApi>
  </PropertyGroup>

  <ItemGroup>
    <Reference Include="Siemens.Engineering">
      <HintPath>$(TiaPublicApi)\Siemens.Engineering.dll</HintPath>
      <Private>false</Private>
    </Reference>
  </ItemGroup>
</Project>
'@

$programTemplate = @'
using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using Siemens.Engineering;
using Siemens.Engineering.HW;

namespace TiaOpennessController
{
    internal static class Program
    {
        private static string publicApiPath = @"__PUBLIC_API__";

        private static int Main(string[] args)
        {
            try
            {
                Options options = Options.Parse(args);
                if (!string.IsNullOrWhiteSpace(options.PublicApiPath))
                {
                    publicApiPath = options.PublicApiPath;
                }

                AppDomain.CurrentDomain.AssemblyResolve += ResolveEngineeringAssembly;
                PreloadEngineeringAssembly();

                return InvokeOpennessRunner(options);
            }
            catch (TargetInvocationException ex)
            {
                Exception inner = ex.InnerException ?? ex;
                Console.Error.WriteLine(inner.GetType().FullName);
                Console.Error.WriteLine(inner.Message);
                Console.Error.WriteLine(inner.StackTrace);
                return 1;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine(ex.GetType().FullName);
                Console.Error.WriteLine(ex.Message);
                Console.Error.WriteLine(ex.StackTrace);
                return 1;
            }
        }

        private static void PreloadEngineeringAssembly()
        {
            string engineeringDll = Path.Combine(publicApiPath, "Siemens.Engineering.dll");
            if (!File.Exists(engineeringDll))
            {
                throw new FileNotFoundException("Siemens.Engineering.dll was not found. Use --api to pass the matching TIA Portal PublicAPI path.", engineeringDll);
            }

            Assembly.LoadFrom(engineeringDll);
        }

        private static Assembly ResolveEngineeringAssembly(object sender, ResolveEventArgs args)
        {
            int commaIndex = args.Name.IndexOf(',');
            if (commaIndex < 0)
            {
                return null;
            }

            string assemblyFile = args.Name.Substring(0, commaIndex) + ".dll";
            string candidate = Path.Combine(publicApiPath, assemblyFile);
            if (File.Exists(candidate))
            {
                return Assembly.LoadFrom(candidate);
            }

            return null;
        }

        private static int InvokeOpennessRunner(Options options)
        {
            Type runnerType = typeof(Program).Assembly.GetType("TiaOpennessController.OpennessRunner", true);
            MethodInfo runMethod = runnerType.GetMethod("Run", BindingFlags.Public | BindingFlags.Static);
            if (runMethod == null)
            {
                throw new MissingMethodException("TiaOpennessController.OpennessRunner", "Run");
            }

            object result = runMethod.Invoke(null, new object[] { options });
            return result is int exitCode ? exitCode : 0;
        }
    }

    internal static class OpennessRunner
    {
        [MethodImpl(MethodImplOptions.NoInlining)]
        public static int Run(Options options)
        {
            TiaPortalMode mode = options.Headless ? TiaPortalMode.WithoutUserInterface : TiaPortalMode.WithUserInterface;

            try
            {
                using (TiaPortal tiaPortal = new TiaPortal(mode))
                {
                    Console.WriteLine("TIA Portal started: " + mode);

                    if (string.IsNullOrWhiteSpace(options.ProjectPath))
                    {
                        Console.WriteLine("No project path supplied. Startup check completed.");
                        return 0;
                    }

                    Project project = tiaPortal.Projects.Open(new FileInfo(options.ProjectPath));
                    try
                    {
                        Console.WriteLine("Opened project: " + project.Name);
                        ListDevices(project);

                        if (!options.DryRun)
                        {
                            project.Save();
                            Console.WriteLine("Project saved.");
                        }
                        else
                        {
                            Console.WriteLine("Dry run: no save performed.");
                        }
                    }
                    finally
                    {
                        project.Close();
                    }
                }

                return 0;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine(ex.GetType().FullName);
                Console.Error.WriteLine(ex.Message);
                Console.Error.WriteLine(ex.StackTrace);
                return 1;
            }
        }

        private static void ListDevices(Project project)
        {
            foreach (Device device in project.Devices)
            {
                Console.WriteLine("Device: " + device.Name);
                foreach (DeviceItem item in device.DeviceItems)
                {
                    Console.WriteLine("  Item: " + item.Name);
                }
            }
        }
    }

    internal sealed class Options
    {
        public bool Headless { get; private set; }
        public string ProjectPath { get; private set; }
        public string PublicApiPath { get; private set; }
        public bool DryRun { get; private set; }

        private Options()
        {
            Headless = false;
            DryRun = true;
        }

        public static Options Parse(string[] args)
        {
            Options options = new Options();

            for (int i = 0; i < args.Length; i++)
            {
                string arg = args[i];
                if (arg == "--headless")
                {
                    options.Headless = true;
                }
                else if (arg == "--ui")
                {
                    options.Headless = false;
                }
                else if (arg == "--write")
                {
                    options.DryRun = false;
                }
                else if (arg == "--project" && i + 1 < args.Length)
                {
                    options.ProjectPath = args[++i];
                }
                else if (arg == "--api" && i + 1 < args.Length)
                {
                    options.PublicApiPath = args[++i];
                }
                else if (arg == "--help" || arg == "-h")
                {
                    PrintUsage();
                    Environment.Exit(0);
                }
                else
                {
                    throw new ArgumentException("Unknown or incomplete argument: " + arg);
                }
            }

            return options;
        }

        private static void PrintUsage()
        {
            Console.WriteLine("Usage:");
            Console.WriteLine("  TiaOpennessController.exe [--ui|--headless] [--project PATH] [--api PUBLIC_API_PATH] [--write]");
            Console.WriteLine();
            Console.WriteLine("Default behavior starts TIA Portal with UI and dry-run mode.");
            Console.WriteLine("The generated project is pinned to the detected PublicAPI path. Use --api to override at runtime.");
        }
    }
}
'@

$csproj = $csprojTemplate.Replace("__PUBLIC_API__", $publicApi)
$program = $programTemplate.Replace("__PUBLIC_API__", $publicApi)

Set-Content -LiteralPath (Join-Path $target "$ProjectName.csproj") -Value $csproj -Encoding UTF8
Set-Content -LiteralPath (Join-Path $target "Program.cs") -Value $program -Encoding UTF8

Write-Host "Created TIA Openness controller scaffold at $target"
Write-Host "TIA version: $resolvedTiaVersion"
Write-Host "PublicAPI path: $publicApi"
Write-Host "Build with: dotnet build `"$target`""
