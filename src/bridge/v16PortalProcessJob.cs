using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

// Only a Portal instance created by our worker is assigned to this job.
public sealed class V16PortalProcessJob : IDisposable
{
    private const int ExtendedLimitInformation = 9;
    private const int KillOnJobClose = 0x2000;
    private readonly SafeFileHandle job;

    public V16PortalProcessJob(int processId)
    {
        job = CreateJobObject(IntPtr.Zero, null);
        if (job.IsInvalid)
        {
            var error = new Win32Exception();
            job.Dispose();
            throw error;
        }

        try
        {
            // JOBOBJECT_EXTENDED_LIMIT_INFORMATION, with LimitFlags at offset 16.
            byte[] limits = new byte[IntPtr.Size == 8 ? 144 : 112];
            BitConverter.GetBytes(KillOnJobClose).CopyTo(limits, 16);
            if (!SetInformationJobObject(job, ExtendedLimitInformation, limits, (uint)limits.Length))
                throw new Win32Exception();

            using (var process = Process.GetProcessById(processId))
            {
                if (!AssignProcessToJobObject(job, process.Handle))
                    throw new Win32Exception();
            }
        }
        catch
        {
            job.Dispose();
            throw;
        }
    }

    public void Dispose()
    {
        job.Dispose();
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateJobObject(IntPtr attributes, string name);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetInformationJobObject(SafeFileHandle job, int kind, byte[] info, uint length);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool AssignProcessToJobObject(SafeFileHandle job, IntPtr process);
}
